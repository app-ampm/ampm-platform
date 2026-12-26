import {
  isFeatureOn,
  isKeptList,
  isOneTask,
  keptList,
  keptPath,
  weddingAt,
  weddingOf,
  type KeptAnswers,
  type KeptRead,
} from "@ampm/api-client";
import {
  meResponse,
  taskDetail,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type AppError,
  type KeptWeddings,
  type MeResponse,
} from "@ampm/core";

import { DayAnswers } from "./day-answers";
import type { DayFile } from "./day-file.types";
import {
  dayKnown,
  heardAgain,
  laterThan,
  newlyKnown,
  standingOf,
  weddingsNow,
  type DayKnown,
} from "./day-known";

const ME = "/me";
const KNOWN = "known";

/** Whether this person's phone keeps their weddings: the team's do, while the wedding day is switched on. */
export const keepsWeddings = (me: MeResponse): boolean =>
  me.principal.type === "staff" &&
  isFeatureOn(me, WEDDINGS_FEATURE) &&
  isFeatureOn(me, WEDDING_DAY_FEATURE);

export interface DayKeeperOptions {
  readonly file: DayFile;
  readonly now?: (() => Date) | undefined;
  /** Told when the file couldn't be read or written; the app goes on without it. */
  readonly onTrouble?: ((error: unknown) => void) | undefined;
}

/**
 * What the phone keeps of its owner's weddings for when there is no signal (D-412): the answers AMPM gave to them, in an
 * encrypted file. Nothing is kept for a client, for a wedding AMPM doesn't name, or for longer than AMPM says; nothing
 * is shown to anybody but whose it is. Everything goes one after the other, so what is forgotten stays forgotten.
 *
 *   const keeper = new DayKeeper({ file: DAY_FILE });
 *   <ApiProvider kept={keeper}>
 */
export class DayKeeper implements KeptAnswers {
  private readonly file: DayFile;
  private readonly now: () => Date;
  private readonly onTrouble: (error: unknown) => void;
  private answers: DayAnswers | null = null;
  private known: DayKnown | null = null;
  /** Raised when somebody signs in or out: what was asked before then is of no use after. */
  private turn = 0;
  private hasNothing = false;
  /** The lists AMPM answered since the app started: a part of one never takes its place. */
  private readonly whole = new Set<string>();
  private last: Promise<unknown> = Promise.resolve();

  constructor({ file, now = () => new Date(), onTrouble = () => undefined }: DayKeeperOptions) {
    this.file = file;
    this.now = now;
    this.onTrouble = onTrouble;
  }

  readonly open = async (path: string): Promise<KeptRead | null> => {
    const isOurs = path === ME || isKeptList(path) || isOneTask(path) || weddingAt(path) !== null;
    if (!isOurs) return null;
    const { turn } = this;
    const last = await this.next(turn, async () => this.lastAt(path));
    return {
      last: last ?? null,
      answered: (data) => void this.next(turn, () => this.answered(path, data)),
      refused: (error) => void this.next(turn, () => this.refused(path, error)),
    };
  };

  /** Keeps the weddings AMPM names, and lets go of every other one. */
  readonly learn = (ownerId: string, { weddings, closesAfterHours }: KeptWeddings): Promise<void> =>
    this.next(this.turn, async () => {
      if (this.known?.ownerId !== ownerId) return;
      await this.know({ ...this.known, weddings, closesAfterHours });
      await this.answers?.keepOnly(weddings.map(({ wedding }) => wedding.id));
    });

  /** Lets go of a wedding's tasks but these: done, or somebody else's now. */
  readonly keepOnlyTasks = (projectId: string, paths: readonly string[]): Promise<void> =>
    this.next(this.turn, async () => this.answers?.keepOnlyTasks(projectId, paths));

  /** Forgets everything, and takes the file and its key away: somebody signed in or out. */
  readonly forget = (): Promise<void> => {
    this.turn += 1;
    return this.next(this.turn, () => this.empty());
  };

  /** One thing after another, and nothing of a turn that is over. What goes wrong is told, never thrown. */
  private next<T>(turn: number, work: () => Promise<T>): Promise<T | undefined> {
    const done = this.last.then(async () => {
      if (turn !== this.turn) return undefined;
      try {
        return await work();
      } catch (error) {
        this.onTrouble(error);
        return undefined;
      }
    });
    this.last = done;
    return done;
  }

  private async opened(mayMake: boolean): Promise<DayAnswers | null> {
    if (this.answers !== null || (this.hasNothing && !mayMake)) return this.answers;
    const database = await this.file.open(mayMake);
    if (database === null) return null;
    this.hasNothing = false;
    this.answers = await DayAnswers.in(database);
    this.known = dayKnown.safeParse(await this.answers.fact(KNOWN)).data ?? null;
    return this.answers;
  }

  private async know(known: DayKnown | null): Promise<void> {
    if (known === null) return;
    this.known = known;
    await this.answers?.putFact(KNOWN, known);
  }

  private async empty(): Promise<void> {
    this.whole.clear();
    this.known = null;
    if (this.hasNothing) return;
    this.answers = null;
    await this.file.remove();
    this.hasNothing = true;
  }

  private async lastAt(path: string): Promise<KeptRead["last"]> {
    const answers = await this.opened(false);
    if (answers === null || this.known === null) return null;
    const now = this.now();
    const standing = standingOf(this.known, now);
    if (standing === "over") await this.empty();
    if (standing !== "open") return null;
    await this.know(laterThan(this.known, now));
    if (path === ME) return (await answers.at(ME)) ?? null;
    if (isKeptList(path)) return this.listAt(path, answers, this.known);
    const kept = await answers.at(path);
    return kept && this.keeps(weddingOf(path, kept.data)) ? kept : null;
  }

  private async listAt(path: string, answers: DayAnswers, known: DayKnown) {
    if (this.whole.has(path)) return null;
    const now = this.now();
    const tasks = (await answers.tasks()).flatMap((body) => taskDetail.safeParse(body).data ?? []);
    const data = keptList(path, {
      ...{ now, userId: known.ownerId },
      weddings: weddingsNow(known, now).map(({ wedding }) => wedding),
      tasks: tasks.filter(({ wedding }) => this.keeps(wedding?.id ?? null)),
    });
    return data === null ? null : { data };
  }

  private keeps(projectId: string | null): boolean {
    const now = this.known ? weddingsNow(this.known, this.now()) : [];
    return now.some(({ wedding }) => wedding.id === projectId);
  }

  private async answered(path: string, data: unknown): Promise<void> {
    if (path === ME) return this.meet(data);
    if (isKeptList(path)) this.whole.add(path);
    const answers = await this.opened(false);
    if (answers === null || this.known === null) return;
    await this.know(heardAgain(this.known, this.now()));
    if (isKeptList(path)) return;
    const projectId = weddingOf(path, data);
    if (this.keeps(projectId)) await answers.put(path, projectId, data);
    else await answers.drop(path);
  }

  /** Who is signed in: whose the file is, or that there is to be none. */
  private async meet(data: unknown): Promise<void> {
    const me = meResponse.safeParse(data).data;
    if (me === undefined || !keepsWeddings(me)) return this.empty();
    if ((await this.opened(true)) === null) return;
    const { userId } = me.principal;
    if (this.known !== null && this.known.ownerId !== userId) await this.answers?.clear();
    const mine = this.known?.ownerId === userId ? this.known : newlyKnown(userId, this.now());
    await this.know(heardAgain(mine, this.now()) ?? mine);
    await this.answers?.put(ME, null, data);
  }

  /** What AMPM refuses is gone from the phone too; signed out or turned away altogether, everything is. */
  private async refused(path: string, { code }: AppError): Promise<void> {
    const isRefusal = code === "not_found" || code === "forbidden";
    if (code === "unauthenticated" || (isRefusal && path === ME)) return this.empty();
    if (!isRefusal || (await this.opened(false)) === null) return;
    await this.answers?.drop(path);
    const projectId = weddingAt(path);
    if (this.known === null || projectId === null || path !== keptPath(projectId, "")) return;
    const weddings = this.known.weddings.filter(({ wedding }) => wedding.id !== projectId);
    await this.know({ ...this.known, weddings });
    await this.answers?.keepOnly(weddings.map(({ wedding }) => wedding.id));
  }
}
