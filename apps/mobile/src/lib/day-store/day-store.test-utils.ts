import type { DayFile, SqlDatabase, SqlValue } from "./day-file.types";

/** The part of Node's own SQLite used here; the app has no Node types, and needs none. */
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...values: readonly SqlValue[]): unknown;
    all(...values: readonly SqlValue[]): unknown[];
  };
  close(): void;
}
const { DatabaseSync } = jest.requireActual<{
  readonly DatabaseSync: new (path: string) => NodeDatabase;
}>("node:sqlite");

/** The day's file on the SQLite Node has: the same statements as on a phone, without the cipher. */
export interface TestFile extends DayFile {
  /** Whether there is a file now, how often one was made, and whether it won't go. */
  readonly state: { hasFile: boolean; made: number; isStuck: boolean };
  /** Everything written in it, as one text, for what must not be there. */
  readonly text: () => string;
}

const asked = (database: NodeDatabase): SqlDatabase => ({
  exec: async (sql) => database.exec(sql),
  run: async (sql, values: readonly SqlValue[] = []) => void database.prepare(sql).run(...values),
  all: async (sql, values: readonly SqlValue[] = []) => database.prepare(sql).all(...values),
});

/**
 * A file that outlives the keeper, as on a phone when the app is opened again.
 *
 *   const file = testFile();
 *   new DayKeeper({ file, now });
 */
export function testFile(): TestFile {
  let database: NodeDatabase | null = null;
  const state = { hasFile: false, made: 0, isStuck: false };
  return {
    state,
    open: async (mayMake) => {
      if (database === null && !mayMake) return null;
      if (database === null) {
        database = new DatabaseSync(":memory:");
        state.hasFile = true;
        state.made += 1;
      }
      return asked(database);
    },
    remove: async () => {
      if (state.isStuck) throw new Error("still there");
      database?.close();
      database = null;
      state.hasFile = false;
    },
    text: () =>
      ["answers", "changes", "photos", "facts"]
        .map((table) => JSON.stringify(database?.prepare(`SELECT * FROM ${table}`).all() ?? []))
        .join(),
  };
}
