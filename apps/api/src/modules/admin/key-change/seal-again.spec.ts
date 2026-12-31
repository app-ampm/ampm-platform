import { randomBytes } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import { signInKeysFor, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { guestLinkSecret, hashGuestLink } from "../../guests/links/guest-link-secret.js";
import { SealAgain } from "./seal-again.js";
import type { SealedColumn, SealedRow, SealedRowsRepository } from "./sealed-rows.repository.js";

/* What follows a change of the encryption key (D-480): everything sealed moves to the new one, once. */

const newKey = () => randomBytes(32).toString("base64");
const [FIRST, SECOND] = [newKey(), newKey()];
const base = { IDENTITY_PROVIDER: "ampm", AUTH_TOKEN_SECRET: "t".repeat(40) } as const;
const before = signInKeysFor({ ...base, AUTH_ENCRYPTION_KEY: FIRST });
const after = signInKeysFor({
  ...base,
  AUTH_ENCRYPTION_KEY: SECOND,
  AUTH_ENCRYPTION_KEY_NUMBER: 2,
  AUTH_ENCRYPTION_KEYS_BEFORE: [{ number: 1, key: FIRST }],
});

/** A column in memory that keeps the repository's word: only what lacks the mark, and only what is still as it was read. */
function column(rows: Map<string, string>) {
  return {
    without: async (mark: string) =>
      [...rows]
        .filter(([, value]) => !value.startsWith(mark))
        .map(([id, sealed]) => ({ id, sealed })),
    replace: vi.fn(async ({ id, sealed: old }: SealedRow, sealed: string) => {
      if (rows.get(id) !== old) return false;
      rows.set(id, sealed);
      return true;
    }),
  } satisfies SealedColumn;
}

function stored({ codes = [], links = [] }: { codes?: object[]; links?: object[] } = {}) {
  const authenticators = new Map([
    ["one", before.box.seal("SECRETONE")],
    ["two", before.box.seal("SECRETTWO")],
  ]);
  const enrolments = new Map([["three", before.box.seal("SECRETTHREE")]]);
  const providerKeys = new Map([["expo", before.providerKeys.seal("{}")]]);
  const rows = {
    authenticators: column(authenticators),
    enrolments: column(enrolments),
    providerKeys: column(providerKeys),
    codesNotOf: vi.fn(async () => codes),
    links: vi.fn(async function* () {
      yield links;
    }),
  };
  const run = (keys: SignInKeys) =>
    new SealAgain(rows as unknown as SealedRowsRepository, keys).run(
      new Date("2027-01-10T06:00:00Z"),
    );
  return { authenticators, enrolments, providerKeys, rows, run };
}

describe("SealAgain", () => {
  it("does nothing while the key was never changed", async () => {
    const { rows, run } = stored();
    expect(await run(before)).toEqual({
      keyInUse: 1,
      authenticators: 0,
      providerKeys: 0,
      unreadable: 0,
      olderKeys: [],
    });
    expect(rows.authenticators.replace).not.toHaveBeenCalled();
    expect(rows.links).not.toHaveBeenCalled();
  });

  it("seals everything with the key in use, once, and the words stay the same", async () => {
    const { authenticators, enrolments, providerKeys, run } = stored();
    expect(await run(after)).toMatchObject({ keyInUse: 2, authenticators: 3, providerKeys: 1 });
    for (const [id, sealed] of [...authenticators, ...enrolments]) {
      expect(sealed, id).toMatch(/^k2\./);
    }
    expect(after.box.open(authenticators.get("one") ?? "")).toBe("SECRETONE");
    expect(after.box.open(enrolments.get("three") ?? "")).toBe("SECRETTHREE");
    expect(after.providerKeys.open(providerKeys.get("expo") ?? "")).toBe("{}");
    expect(await run(after)).toMatchObject({ authenticators: 0, providerKeys: 0, unreadable: 0 });
  });

  it("leaves what somebody changed meanwhile, and does not count it", async () => {
    const { authenticators, rows, run } = stored();
    const theirs = after.box.seal("NEWSECRET");
    const { replace } = rows.authenticators;
    const real = replace.getMockImplementation();
    replace.mockImplementationOnce(async (row, sealed) => {
      authenticators.set(row.id, theirs);
      return real?.(row, sealed) ?? false;
    });
    expect(await run(after)).toMatchObject({ authenticators: 2, unreadable: 0 });
    expect(authenticators.get("one")).toBe(theirs);
  });

  it("counts what no key at hand opens, leaves it as it is and goes on with the rest", async () => {
    const { authenticators, run } = stored();
    const foreign = signInKeysFor({ ...base, AUTH_ENCRYPTION_KEY: newKey() }).box.seal("X");
    authenticators.set("one", foreign).set("four", "damaged");
    expect(await run(after)).toMatchObject({ authenticators: 2, unreadable: 2 });
    expect(authenticators.get("one")).toBe(foreign);
  });

  it("says what still needs an older key, and what a key took with it that is gone", async () => {
    const link = (id: string, keys: SignInKeys) => ({
      id,
      tokenHash: hashGuestLink(guestLinkSecret(id, keys.guestLinks)),
    });
    const links = [link("a", before), link("b", before), link("c", after)];
    const codes = [
      { number: 1, codes: 9 },
      { number: 7, codes: 4 },
    ];
    expect((await stored({ codes, links }).run(after)).olderKeys).toEqual([
      { number: 1, isAtHand: true, recoveryCodes: 9, guestLinks: 2 },
      { number: 7, isAtHand: false, recoveryCodes: 4, guestLinks: 0 },
    ]);
  });
});
