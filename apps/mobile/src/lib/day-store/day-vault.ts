import { DayAnswers } from "./day-answers";
import { DayChanges } from "./day-changes";
import type { DayFile } from "./day-file.types";
import { DayPhotos } from "./day-photos";
import { bringUpToDate } from "./day-tables";

export interface DayTables {
  readonly answers: DayAnswers;
  readonly changes: DayChanges;
  readonly photos: DayPhotos;
}

/**
 * The day's file, opened once it is needed, with one thing done in it after another, so that what is forgotten stays
 * forgotten. What goes wrong is told, never thrown: the app goes on without the file.
 *
 *   const tables = await vault.next(vault.turn, () => vault.opened(false));
 */
export class DayVault {
  /** Raised when somebody signs in or out: what was asked before then is of no use after. */
  turn = 0;
  private tables: DayTables | null = null;
  private hasNothing = false;
  /** It was to go and didn't: nothing is read from it, or written, until it has. */
  private mustGo = false;
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly file: DayFile,
    private readonly onTrouble: (error: unknown) => void,
  ) {}

  /** One thing after another, and nothing of a turn that is over. */
  next<T>(turn: number, work: () => Promise<T>): Promise<T | undefined> {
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

  /** Null where there is no file, unless one may be made. */
  async opened(mayMake: boolean): Promise<DayTables | null> {
    if (this.mustGo) await this.empty();
    if (this.tables !== null || (this.hasNothing && !mayMake)) return this.tables;
    const database = await this.file.open(mayMake);
    if (database === null) return null;
    this.hasNothing = false;
    await bringUpToDate(database);
    this.tables = {
      answers: new DayAnswers(database),
      changes: new DayChanges(database),
      photos: new DayPhotos(database),
    };
    return this.tables;
  }

  /** Takes the file and its key away. */
  async empty(): Promise<void> {
    if (this.hasNothing) return;
    this.tables = null;
    this.mustGo = true;
    await this.file.remove();
    this.mustGo = false;
    this.hasNothing = true;
  }
}
