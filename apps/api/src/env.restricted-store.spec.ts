import { describe, expect, it } from "vitest";

import { loadEnv } from "./env.js";

const key = (fill: number) => Buffer.alloc(32, fill).toString("base64");

const base = {
  DATABASE_URL: "postgres://localhost:5432/ampm",
  IDENTITY_PROVIDER: "local",
  IDENTITY_LOCAL_SECRET: "x".repeat(32),
  STORAGE_LOCAL_DIR: "/data/storage",
};
const store = { RESTRICTED_STORE_DIR: "/restricted", RESTRICTED_STORE_KEY: key(3) };

describe("loadEnv: the restricted store of identity documents (D-392)", () => {
  it("is not set up unless it is said, and takes a folder and a key of its own", () => {
    expect(loadEnv(base).RESTRICTED_STORE_KEY).toBeUndefined();
    expect(loadEnv({ ...base, ...store })).toMatchObject(store);
  });

  it("needs both or neither", () => {
    const { RESTRICTED_STORE_KEY: _key, ...keyless } = store;
    const { RESTRICTED_STORE_DIR: _dir, ...homeless } = store;
    expect(() => loadEnv({ ...base, ...keyless })).toThrow(/RESTRICTED_STORE_KEY/);
    expect(() => loadEnv({ ...base, ...homeless })).toThrow(/RESTRICTED_STORE_DIR/);
  });

  it.each(["/data/storage", "/data/storage/identity", "/data", "/data/storage/../storage/x"])(
    "refuses a folder that shares %s with the ordinary files",
    (dir) => {
      expect(() => loadEnv({ ...base, ...store, RESTRICTED_STORE_DIR: dir })).toThrow(/apart from/);
    },
  );

  it("takes a folder beside it whose name begins alike", () => {
    const beside = { ...base, ...store, RESTRICTED_STORE_DIR: "/data/storage-restricted" };
    expect(() => loadEnv(beside)).not.toThrow();
  });

  it("refuses the key of the staff's authenticators, and one that is not 32 bytes", () => {
    const shared = { ...base, ...store, AUTH_ENCRYPTION_KEY: store.RESTRICTED_STORE_KEY };
    expect(() => loadEnv(shared)).toThrow(/key of its own/);
    const older = { ...shared, AUTH_ENCRYPTION_KEY: key(9), AUTH_ENCRYPTION_KEY_NUMBER: "2" };
    const before = `1:${store.RESTRICTED_STORE_KEY}`;
    expect(() => loadEnv({ ...older, AUTH_ENCRYPTION_KEYS_BEFORE: before })).toThrow(
      /key of its own/,
    );
    const short = { ...store, RESTRICTED_STORE_KEY: Buffer.alloc(16).toString("base64") };
    expect(() => loadEnv({ ...base, ...short })).toThrow(/32 bytes/);
  });
});
