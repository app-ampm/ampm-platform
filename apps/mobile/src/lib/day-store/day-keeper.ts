import {
  answerWith,
  isFeatureOn,
  isKeptList,
  isOneTask,
  keptPath,
  weddingAt,
  weddingOf,
  type DecidedChange,
  type KeptDay,
  type KeptNews,
  type KeptRead,
  type WaitingChanges,
} from "@ampm/api-client";
import {
  meResponse,
  phoneChange,
  timedUuid,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type AppError,
  type KeptWeddings,
  type MeResponse,
  type NewPhoneChange,
} from "@ampm/core";

import type { DayFile } from "./day-file.types";
import {
  dayKnown,
  heardAgain,
  laterThan,
  newlyKnown,
  ownerOf,
  standingOf,
  weddingsNow,
  type DayKnown,
} from "./day-known";
import { listFrom } from "./day-lists";
import { DayVault, type DayTables } from "./day-vault";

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
 * them (D-412), and what they changed that AMPM hasn't decided yet (D-413). Nothing is kept for a client, for a wedding
 * AMPM doesn't name, or for longer than AMPM says; nothing is shown to anybody but whose it is.
 *
 *   const keeper = new DayKeeper({ file: DAY_FILE, random: () => uuid.v4() });
 *   <ApiProvider phone={phoneOf(keeper)}>
 */
export class DayKeeper implements KeptDay {
  private readonly vault: DayVault;
  private readonly now: () => Date;
  private readonly random: () => string;
  private tables: DayTables | null = null;
  private known: DayKnown | null = null;
  /** The lists AMPM answered since the app started: a part of one never takes its place. */
  private readonly whole = new Set<string>();
  private readonly listeners = new Set<(news: KeptNews) => void>();

  constructor({ file, random, now, onTrouble }: DayKeeperOptions) {
    this.vault = new DayVault(file, onTrouble ?? (() => undefined));
    this.now = now ?? (() => new Date());
    this.random = random;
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

  readonly put = async (made: NewPhoneChange) =>
    (await this.next(async ({ changes }, known) => {
      const now = this.now();
      if (standingOf(known, now) !== "open" || !this.keeps(made.projectId)) return null;
      const stamped = {
        ...{ id: timedUuid(this.random(), now.getTime()), happenedAt: now.toISOString() },
        ...made,
      };
      const change = phoneChange.safeParse(stamped).data;
      if (change === undefined) return null;
      await changes.add(known.ownerId, change);
      this.tell({ kind: "changes" });
      return { change, by: ownerOf(known) };
    })) ?? null;

  readonly waiting = async (): Promise<WaitingChanges | null> =>
    (await this.next(async (_tables, known) => this.waitingOf(known))) ?? null;

  readonly decided = (answers: readonly DecidedChange[]): Promise<unknown> =>
    this.next(async ({ changes }) => {
      for (const answer of answers) await changes.decided(answer);
      if (answers.length > 0) this.tell({ kind: "changes" });
    });

  readonly subscribe = (told: (news: KeptNews) => void): (() => void) => {
    this.listeners.add(told);
    return () => void this.listeners.delete(told);
  };

  /** Keeps the weddings AMPM names, and lets go of every other one. */
  readonly learn = (ownerId: string, { weddings, closesAfterHours }: KeptWeddings) =>
    this.next(async (_tables, known) => {
      if (known.ownerId !== ownerId) return;
      await this.keepOnly({ ...known, weddings, closesAfterHours });
    });

  /** Lets go of a wedding's parts but these: the others are no longer its owner's to read. */
  readonly keepOnlyParts = (projectId: string, paths: readonly string[]) =>
    this.next(({ answers }) => answers.keepOnlyParts(projectId, paths));

  /** Lets go of a wedding's tasks but these: done, or somebody else's now. */
  readonly keepOnlyTasks = (projectId: string, paths: readonly string[]) =>
    this.next(({ answers }) => answers.keepOnlyTasks(projectId, paths));

  /** Lets go of what can't be read any more by now, with nobody reading anything. */
  readonly look = () =>
    this.next(async (_tables, known) => {
      if (standingOf(known, this.now()) === "over") await this.shut();
    });

  /**
   * Lets go of the answers: nobody is signed in any more, or somebody has just signed in. What waits to be sent stays for
   * whoever made it, and nobody else is shown it.
   */
  readonly signedOut = (): Promise<unknown> => {
    this.vault.turn += 1;
    return this.vault.next(this.vault.turn, () => this.shut());
  };

  /** Forgets everything, and takes the file and its key away: its owner signed out. */
  readonly forget = (): Promise<unknown> => {
    this.vault.turn += 1;
    return this.vault.next(this.vault.turn, () => this.empty());
  };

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
    await this.tables?.answers.keepOnly(known.weddings.map(({ wedding }) => wedding.id));
  }

  /** Lets go of the answers, and of the file with them unless something in it waits to be sent. */
  private async shut(): Promise<void> {
    const tables = await this.opened(false).catch(() => null);
    const wasOpen = this.known !== null;
    if (tables && (await tables.changes.hasAny())) {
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
    const waiting = await this.waitingOf(this.known);
    if (isKeptList(path)) {
      if (this.whole.has(path)) return null;
      const [kept, all] = [weddingsNow(this.known, now), await tables.answers.tasks()];
      const data = listFrom(path, { kept, tasks: all, waiting, now });
      return data === null ? null : { data };
    }
    const kept = await tables.answers.at(path);
    if (!kept || !this.keeps(weddingOf(path, kept.data))) return null;
    return { data: answerWith(path, kept.data, waiting) };
  }

  private async waitingOf(known: DayKnown): Promise<WaitingChanges> {
    const by = ownerOf(known);
    const waiting = await this.tables?.changes.waiting(known.ownerId);
    return { ...(waiting ?? { changes: [], toSend: [] }), by };
  }

  private keeps(projectId: string | null): boolean {
    const now = this.known ? weddingsNow(this.known, this.now()) : [];
    return now.some(({ wedding }) => wedding.id === projectId);
  }

  private async answered(path: string, data: unknown): Promise<unknown> {
    if (path === ME) return this.meet(data);
    if (isKeptList(path)) this.whole.add(path);
    const tables = await this.opened(false);
    if (tables === null || this.known === null) return undefined;
    await this.know(heardAgain(this.known, this.now()));
    const waiting = await this.waitingOf(this.known);
    if (isKeptList(path)) return answerWith(path, data, waiting);
    const projectId = weddingOf(path, data);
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
