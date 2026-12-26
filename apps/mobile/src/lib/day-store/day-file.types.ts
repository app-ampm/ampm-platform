export type SqlValue = string | number | null;

/** The few things the day's store asks of SQLite, so that its tests run on the one Node has. */
export interface SqlDatabase {
  /** Runs statements that take no values and answer nothing. */
  readonly exec: (sql: string) => Promise<void>;
  readonly run: (sql: string, values?: readonly SqlValue[]) => Promise<void>;
  readonly all: (sql: string, values?: readonly SqlValue[]) => Promise<readonly unknown[]>;
}

/** The one encrypted file of the wedding day on this phone (D-412). */
export interface DayFile {
  /**
   * Opens it. Null where there is none yet, unless it may be made; and always null on a phone that can't keep one
   * encrypted: nothing is ever written in the clear.
   */
  readonly open: (mayMake: boolean) => Promise<SqlDatabase | null>;
  /** Takes the file and its key away for good. */
  readonly remove: () => Promise<void>;
}
