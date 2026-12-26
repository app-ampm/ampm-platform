import { uuid } from "expo";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";

import type { DayFile, SqlDatabase } from "./day-file.types";

const FILE = "ampm-day.db";
const KEY = "ampm.dayKey";

/** Read only while the phone is unlocked, and never carried to another phone by a backup. */
const HERE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** 32 bytes as SQLCipher takes them, from the phone's own source of randomness. */
const makeKey = (): string => `${uuid.v4()}${uuid.v4()}`.replaceAll("-", "");

async function keyOf(mayMake: boolean): Promise<string | null> {
  const kept = await SecureStore.getItemAsync(KEY, HERE_ONLY);
  if (kept !== null || !mayMake) return kept;
  const made = makeKey();
  await SecureStore.setItemAsync(KEY, made, HERE_ONLY);
  return made;
}

let opened: SQLite.SQLiteDatabase | null = null;

/** What SQLite says of a file that is damaged, or that its key isn't the one of: nobody will ever read it. */
const UNREADABLE = /error code (?:11|26)\b|not a database|malformed/i;
const isUnreadable = (error: unknown): boolean =>
  error instanceof Error && UNREADABLE.test(error.message);

const deleteFile = (): Promise<void> => SQLite.deleteDatabaseAsync(FILE).catch(() => undefined);

/** Opens the file with its key: false where this build has no SQLCipher. Throws when the key isn't the file's. */
async function unlock(database: SQLite.SQLiteDatabase, key: string): Promise<boolean> {
  await database.execAsync(`PRAGMA key = "x'${key}'"`);
  const cipher = await database.getFirstAsync<{ cipher_version?: string }>("PRAGMA cipher_version");
  if (!cipher?.cipher_version) return false;
  // The first thing read from the file: a wrong key is only found out here.
  await database.getFirstAsync("SELECT count(*) AS tables FROM sqlite_master");
  await database.execAsync("PRAGMA secure_delete = ON");
  return true;
}

async function openWith(key: string): Promise<SQLite.SQLiteDatabase | null> {
  const database = await SQLite.openDatabaseAsync(FILE);
  try {
    if (await unlock(database, key)) return database;
  } catch (error) {
    await database.closeAsync();
    throw error;
  }
  await database.closeAsync();
  await deleteFile();
  return null;
}

/** Never SQLite's own error, which could say what was asked of the file, its key included. */
const couldNotOpen = (): Error => new Error("The file of the wedding day could not be opened");

const asked = (database: SQLite.SQLiteDatabase): SqlDatabase => ({
  exec: (sql) => database.execAsync(sql),
  run: async (sql, values = []) => void (await database.runAsync(sql, [...values])),
  all: (sql, values = []) => database.getAllAsync(sql, [...values]),
});

export const DAY_FILE: DayFile = {
  open: async (mayMake) => {
    const key = await keyOf(mayMake);
    if (key === null) return null;
    try {
      opened = await openWith(key);
    } catch (error) {
      // Full, or busy: it can be opened another time, and what waits in it to be sent is still there then.
      if (!isUnreadable(error)) throw couldNotOpen();
      await deleteFile();
      opened = await openWith(key).catch(() => {
        throw couldNotOpen();
      });
    }
    return opened && asked(opened);
  },
  remove: async () => {
    const database = opened;
    opened = null;
    await database?.closeAsync().catch(() => undefined);
    // The key first: without it the file is noise, even if it could not be deleted. Neither waits for the other.
    const [key] = await Promise.allSettled([
      SecureStore.deleteItemAsync(KEY, HERE_ONLY),
      deleteFile(),
    ]);
    if (key.status === "rejected") throw new Error("The key of the wedding day is still there");
  },
};
