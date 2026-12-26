import {
  answerWith,
  isFeatureOn,
  isKeptList,
  isOneTask,
  keptPath,
  oneFunctionAt,
  weddingAt,
  weddingOf,
  type KeptDay,
  type KeptNews,
  type KeptRead,
} from "@ampm/api-client";
import {
  meResponse,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type AppError,
  type KeptWeddings,
  type MeResponse,
} from "@ampm/core";

import type { DayFile } from "./day-file.types";
import {
  dayKnown,
  heardAgain,
  keepsNow,
  laterThan,
  newlyKnown,
  standingOf,
  weddingsNow,
  type DayKnown,
} from "./day-known";
import { listFrom } from "./day-lists";
import { ownList } from "./day-own-list";
import { keptAt } from "./day-reads";
import { DayVault, type DayTables } from "./day-vault";
import { waitingOf } from "./day-waiting";

const ME = "/me";
const KNOWN = "known";

/** Whether this person's phone keeps their weddings: the team's do, while the wedding day is switched on. */
export const keepsWeddings = (me: MeResponse): boolean =>
  me.principal.type === "staff" &&
  isFeatureOn(me, WEDDINGS_FEATURE) &&
  isFeatureOn(me, WEDDING_DAY_FEATURE);

export interface DayKeeperOptions {
  readonly file: DayFile;
  /** A random UUID, from the phone's own source. */
  readonly random: () => string;
  readonly now?: (() => Date) | undefined;
  /** Told when the file couldn't be read or written; the app goes on without it. */
  readonly onTrouble?: ((error: unknown) => void) | undefined;
}

/**
 * What the phone keeps of its owner's weddings for when there is no signal, in an encrypted file: the answers AMPM gave to
 * them (D-412), what they changed that AMPM hasn't decided yet (D-413) and the photos it hasn't got (D-416). Nothing is kept for a client, for a wedding
 * AMPM doesn't name, or for longer than AMPM says; nothing is shown to anybody but whose it is.
 *
 *   const keeper = new DayKeeper({ file: DAY_FILE, random: () => uuid.v4() });
 *   <ApiProvider phone={phoneOf(keeper)}>
 */
export class DayKeeper implements KeptDay {
  private readonly vault: DayVault;
  private readonly now: () => Date;
  private tables: DayTables | null = null;
  private known: DayKnown | null = null;
  /** The lists AMPM answered since the app started: a part of one never takes its place. */
  private readonly whole = new Set<string>();
  private readonly listeners = new Set<(news: KeptNews) => void>();
  /** Its owner signed out: everything goes, whoever signs in meanwhile. */
  private mustForget = false;
  readonly put: KeptDay["put"];
  readonly waiting: KeptDay["waiting"];
  readonly decided: KeptDay["decided"];
  readonly photos: KeptDay["photos"];
  readonly standing: KeptDay["standing"];
  readonly seen: KeptDay["seen"];

  constructor({ file, random, now, onTrouble }: DayKeeperOptions) {
    this.vault = new DayVault(file, onTrouble ?? (() => undefined));
    this.now = now ?? (() => new Date());
    const list = ownList({
      ...{ random, now: this.now, within: (work) => this.next(work) },
      tell: () => this.tell({ kind: "changes" }),
    });
    ({ put: this.put, waiting: this.waiting, decided: this.decided } = list);
    ({ photos: this.photos, standing: this.standing, seen: this.seen } = list);
  }

  readonly open = async (path: string): Promise<KeptRead | null> => {
    const isOurs = path === ME || isKeptList(path) || isOneTask(path) || weddingAt(path) !== null;
    if (!isOurs) return null;
    const { turn } = this.vault;
    const last = await this.vault.next(turn, async () => this.lastAt(path));
    return {
      last: last ?? null,
      answered: (data) => this.vault.next(turn, () => this.answered(path, data)),
      refused: (error) => void this.vault.next(turn, () => this.refused(path, error)),
    };
  };

  readonly subscribe = (told: (news: KeptNews) => void): (() => void) => {
    this.listeners.add(told);
    return () => void this.listeners.delete(told);
  };

  /** Keeps the weddings AMPM names, and lets go of every other one. */
  readonly learn = (ownerId: string, told: KeptWeddings) =>
    this.next(async (_tables, known) => {
      if (known.ownerId !== ownerId) return;
      await this.keepOnly({ ...known, ...told });
      if (known.signInEndsAt !== told.signInEndsAt) this.tell({ kind: "changes" });
    });

  /** Lets go of what is under a wedding but these (`keptUnder`): the rest is no longer its owner's to read. */
  readonly keepOnlyParts = (projectId: string, patterns: readonly string[]) =>
    this.next(({ answers }) => answers.keepOnlyParts(projectId, patterns));

  /** Lets go of a wedding's tasks but these: done, or somebody else's now. */
  readonly keepOnlyTasks = (projectId: string, paths: readonly string[]) =>
    this.next(({ answers }) => answers.keepOnlyTasks(projectId, paths));

  /** Lets go of what can't be read any more by now, with nobody reading anything. */
  readonly look = () =>
    this.next(async (_tables, known) => {
      if (standingOf(known, this.now()) === "over") await this.shut();
    });

  /** Asked before a sign-out, which may come after AMPM has ended the session: nobody has to be known for it. */
  readonly unsent = async (): Promise<number | null> => {
    const count = async () => {
      const tables = await this.opened(false);
      return tables ? (await tables.changes.unsent()) + (await tables.photos.unsent()) : 0;
    };
    return (await this.vault.next(this.vault.turn, count)) ?? null;
  };

  /**
   * Lets go of the answers: nobody is signed in any more, or somebody has just signed in. What waits to be sent stays for
   * whoever made it, and nobody else is shown it. Answers whether they are gone.
   */
  readonly signedOut = (): Promise<boolean> => this.letGo();

  /** Forgets everything, and takes the file and its key away: its owner signed out. Answers whether it is gone. */
  readonly forget = (): Promise<boolean> => {
    this.mustForget = true;
    return this.letGo();
  };

  private async letGo(): Promise<boolean> {
    this.vault.turn += 1;
    const isGone = await this.vault.next(this.vault.turn, async () => {
      await (this.mustForget ? this.empty() : this.shut());
      this.mustForget = false;
      return true;
    });
    return isGone === true;
  }

  /** Does something with the file while it is known whose it is. */
  private next<T>(work: (tables: DayTables, known: DayKnown) => Promise<T>) {
    return this.vault.next(this.vault.turn, async () => {
      const tables = await this.opened(false);
      return tables && this.known ? work(tables, this.known) : undefined;
    });
  }

  private tell(news: KeptNews): void {
    for (const told of this.listeners) told(news);
  }

  private async opened(mayMake: boolean): Promise<DayTables | null> {
    if (this.tables !== null) return this.tables;
    this.tables = await this.vault.opened(mayMake);
    const known = await this.tables?.answers.fact(KNOWN);
    this.known = dayKnown.safeParse(known).data ?? null;
    return this.tables;
  }

  private async know(known: DayKnown | null): Promise<void> {
    if (known === null) return;
    this.known = known;
    await this.tables?.answers.putFact(KNOWN, known);
  }

  private async keepOnly(known: DayKnown): Promise<void> {
    await this.know(known);
    const ids = known.weddings.map(({ wedding }) => wedding.id);
    await this.tables?.answers.keepOnly(ids);
    await this.tables?.changes.keepWordsOnly(ids);
  }

  /**
   * Lets go of the answers, and of the file with them unless something in it waits to be sent. One that can't be opened
   * now may be another time, and what waits in it is then still there.
   */
  private async shut(): Promise<void> {
    const tables = await this.opened(false);
    const wasOpen = this.known !== null;
    if (tables && ((await tables.changes.hasAny()) || (await tables.photos.hasAny()))) {
      this.whole.clear();
      this.known = null;
      await tables.answers.clear();
    } else await this.empty();
    if (wasOpen) this.tell({ kind: "gone", projectId: null });
  }

  private async empty(): Promise<void> {
    this.whole.clear();
    this.known = null;
    this.tables = null;
    await this.vault.empty();
  }

  private async lastAt(path: string): Promise<KeptRead["last"]> {
    const tables = await this.opened(false);
    if (tables === null || this.known === null) return null;
    const now = this.now();
    const standing = standingOf(this.known, now);
    if (standing === "over") await this.shut();
    if (standing !== "open") return null;
    await this.know(laterThan(this.known, now));
    if (path === ME) return (await tables.answers.at(ME)) ?? null;
    const waiting = await waitingOf(tables, this.known);
    if (isKeptList(path)) {
      if (this.whole.has(path)) return null;
      const [kept, all] = [weddingsNow(this.known, now), await tables.answers.tasks()];
      const data = listFrom(path, { kept, tasks: all, waiting, now });
      return data === null ? null : { data };
    }
    const kept = await keptAt(path, tables.answers);
    if (!kept || !this.keeps(weddingOf(path, kept.data))) return null;
    return { data: answerWith(path, kept.data, waiting) };
  }

  private keeps(projectId: string | null): boolean {
    return this.known !== null && keepsNow(this.known, projectId, this.now());
  }

  private async answered(path: string, data: unknown): Promise<unknown> {
    if (path === ME) return this.meet(data);
    if (isKeptList(path)) this.whole.add(path);
    const tables = await this.opened(false);
    if (tables === null || this.known === null) return undefined;
    await this.know(heardAgain(this.known, this.now()));
    const waiting = await waitingOf(tables, this.known);
    if (isKeptList(path)) return answerWith(path, data, waiting);
    const projectId = weddingOf(path, data);
    if (oneFunctionAt(path) !== null) return undefined;
    if (this.keeps(projectId)) await tables.answers.put(path, projectId, data);
    else await tables.answers.drop(path);
    return answerWith(path, data, waiting);
  }

  /** Who is signed in: whose the file is, or that there is to be none. */
  private async meet(data: unknown): Promise<void> {
    const me = meResponse.safeParse(data).data;
    if (me === undefined) return this.shut();
    const isKept = keepsWeddings(me);
    const { userId } = me.principal;
    const tables = await this.opened(isKept);
    // Whoever had this phone before is somebody else, and what they left waiting isn't this person's.
    await tables?.changes.keepOnlyOf(userId);
    await tables?.photos.keepOnlyOf(userId);
    if (!isKept) return this.shut();
    if (tables === null) return;
    const isMine = this.known?.ownerId === userId;
    if (!isMine) await tables.answers.clear();
    const mine = isMine && this.known ? this.known : newlyKnown(me.principal, this.now());
    await this.know(heardAgain(mine, this.now()) ?? mine);
    await tables.answers.put(ME, null, data);
    // They may have left something waiting when they were last signed in.
    if (!isMine) this.tell({ kind: "changes" });
  }

  /** What AMPM refuses is gone from the phone too; signed out or turned away altogether, everything is. */
  private async refused(path: string, { code }: AppError): Promise<void> {
    const isRefusal = code === "not_found" || code === "forbidden";
    if (code === "unauthenticated" || (isRefusal && path === ME)) return this.shut();
    if (!isRefusal) return;
    await (await this.opened(false))?.answers.drop(path);
    const projectId = weddingAt(path);
    if (this.known === null || projectId === null || path !== keptPath(projectId, "")) return;
    const { weddings } = this.known;
    const left = weddings.filter(({ wedding }) => wedding.id !== projectId);
    await this.keepOnly({ ...this.known, weddings: left });
    if (left.length < weddings.length) this.tell({ kind: "gone", projectId });
  }
}
