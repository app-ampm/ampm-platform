import { describe, expect, it } from "vitest";

import { loadEnv } from "./env.js";

/** AMPM's own keys and the ones before them (D-480). Made here, so that no secret stands in the repository. */
const key = (byte: number) => Buffer.alloc(32, byte).toString("base64");
const base = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://localhost:5432/ampm_test",
  IDENTITY_PROVIDER: "ampm",
  AUTH_TOKEN_SECRET: "t".repeat(40),
  AUTH_ENCRYPTION_KEY: key(1),
};
const changed = {
  ...base,
  AUTH_ENCRYPTION_KEY: key(3),
  AUTH_ENCRYPTION_KEY_NUMBER: "3",
  AUTH_ENCRYPTION_KEYS_BEFORE: `1:${key(1)} 2:${key(2)}`,
};

describe("the keys at hand", () => {
  it("are one, number 1, until it is changed", () => {
    expect(loadEnv(base)).toMatchObject({
      AUTH_ENCRYPTION_KEY_NUMBER: 1,
      AUTH_ENCRYPTION_KEYS_BEFORE: [],
    });
    expect(loadEnv({ ...base, AUTH_ENCRYPTION_KEYS_BEFORE: "" })).toMatchObject({
      AUTH_ENCRYPTION_KEYS_BEFORE: [],
    });
  });

  it("are the one in use and those before it, each with its number", () => {
    expect(loadEnv(changed)).toMatchObject({
      AUTH_ENCRYPTION_KEY: key(3),
      AUTH_ENCRYPTION_KEY_NUMBER: 3,
      AUTH_ENCRYPTION_KEYS_BEFORE: [
        { number: 1, key: key(1) },
        { number: 2, key: key(2) },
      ],
    });
  });

  it.each([
    ["a number that two share", `3:${key(1)}`, /a number of its own/],
    ["the key in use among those before it", `1:${key(3)}`, /there twice/],
    ["a key without its number", key(1), /a number, a colon and the key/],
    ["number 0", `0:${key(1)}`, /a number, a colon and the key/],
    ["a key that is too short", `1:${Buffer.alloc(16, 1).toString("base64")}`, /exactly 32 bytes/],
  ])("are refused with %s, and the message holds no key", (_what, before, message) => {
    const start = () => loadEnv({ ...changed, AUTH_ENCRYPTION_KEYS_BEFORE: before });
    expect(start).toThrow(message);
    expect(start).not.toThrow(new RegExp(key(1).slice(0, 20)));
  });
});

describe("a signing secret and the one before it", () => {
  it.each(["AUTH_TOKEN_SECRET", "MEDIA_SIGNING_SECRET"] as const)("are two, for %s", (name) => {
    const both = { ...base, [name]: "n".repeat(40), [`${name}_BEFORE`]: "o".repeat(40) };
    expect(loadEnv(both)).toMatchObject({ [`${name}_BEFORE`]: "o".repeat(40) });
    const same = { ...both, [`${name}_BEFORE`]: "n".repeat(40) };
    expect(() => loadEnv(same)).toThrow(new RegExp(`another than ${name}`));
  });

  it("is refused alone", () => {
    const alone = { ...base, MEDIA_SIGNING_SECRET_BEFORE: "o".repeat(40) };
    expect(() => loadEnv(alone)).toThrow(/another than MEDIA_SIGNING_SECRET/);
  });
});
