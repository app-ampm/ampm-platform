import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";

import { DAY_FILE } from "./day-file.native";

/* D-412: nothing of a wedding is ever written in the clear. */

jest.mock("expo-sqlite", () => ({ openDatabaseAsync: jest.fn(), deleteDatabaseAsync: jest.fn() }));

const secure = jest.mocked(SecureStore);
const sqlite = jest.mocked(SQLite);
const HEX_KEY = /^[0-9a-f]{64}$/;

const asked: string[] = [];
let cipher: object | null;
let isUnreadable: boolean;
const database = {
  execAsync: jest.fn(async (sql: string) => void asked.push(sql)),
  getFirstAsync: jest.fn(async (sql: string) => {
    asked.push(sql);
    if (sql.includes("cipher_version")) return cipher;
    if (isUnreadable) throw new Error("file is not a database");
    return { tables: 0 };
  }),
  closeAsync: jest.fn(async () => undefined),
};

beforeEach(async () => {
  sqlite.deleteDatabaseAsync.mockResolvedValue(undefined);
  await DAY_FILE.remove();
  jest.clearAllMocks();
  asked.length = 0;
  cipher = { cipher_version: "4.6.1 community" };
  isUnreadable = false;
  secure.getItemAsync.mockResolvedValue(null);
  sqlite.openDatabaseAsync.mockResolvedValue(database as never);
});

const keptKey = () => String(secure.setItemAsync.mock.calls[0]?.[1]);

it("makes a key of its own, for this phone alone, and gives it before anything else is asked", async () => {
  expect(await DAY_FILE.open(true)).not.toBeNull();
  expect(keptKey()).toMatch(HEX_KEY);
  expect(secure.setItemAsync.mock.calls[0]?.[2]).toEqual({
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  expect(asked[0]).toBe(`PRAGMA key = "x'${keptKey()}'"`);
});

it("opens again with the key it kept, and makes nothing when it is only asked to look", async () => {
  expect(await DAY_FILE.open(false)).toBeNull();
  expect(sqlite.openDatabaseAsync).not.toHaveBeenCalled();
  secure.getItemAsync.mockResolvedValue("ab".repeat(32));
  expect(await DAY_FILE.open(false)).not.toBeNull();
  expect(asked[0]).toContain("ab".repeat(32));
  expect(secure.setItemAsync).not.toHaveBeenCalled();
});

it("keeps nothing at all in an app built without the cipher", async () => {
  cipher = null;
  expect(await DAY_FILE.open(true)).toBeNull();
  expect(database.closeAsync).toHaveBeenCalled();
  expect(sqlite.deleteDatabaseAsync).toHaveBeenCalledTimes(1);
});

it("begins again with a file its key can't open, and never says the key when that fails too", async () => {
  isUnreadable = true;
  sqlite.deleteDatabaseAsync.mockImplementationOnce(async () => void (isUnreadable = false));
  expect(await DAY_FILE.open(true)).not.toBeNull();
  isUnreadable = true;
  await expect(DAY_FILE.open(true)).rejects.toThrow(
    "The file of the wedding day could not be opened",
  );
});

it("leaves a file alone that only couldn't be opened now: what waits in it is still to be sent", async () => {
  database.getFirstAsync.mockRejectedValueOnce(
    new Error("Error code 13: database or disk is full"),
  );
  await expect(DAY_FILE.open(true)).rejects.toThrow(
    "The file of the wedding day could not be opened",
  );
  expect(database.closeAsync).toHaveBeenCalled();
  expect(sqlite.deleteDatabaseAsync).not.toHaveBeenCalled();
});

it("leaves the file alone while the phone is locked and its key can't be read", async () => {
  secure.getItemAsync.mockRejectedValue(new Error("User interaction is not allowed"));
  await expect(DAY_FILE.open(true)).rejects.toThrow();
  expect(sqlite.deleteDatabaseAsync).not.toHaveBeenCalled();
});

it("takes the key and the file away, the key even where the file won't go", async () => {
  await DAY_FILE.open(true);
  sqlite.deleteDatabaseAsync.mockRejectedValue(new Error("busy"));
  await DAY_FILE.remove();
  expect(database.closeAsync).toHaveBeenCalled();
  expect(secure.deleteItemAsync).toHaveBeenCalledWith("ampm.dayKey", expect.anything());
});
