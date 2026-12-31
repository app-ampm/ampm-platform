import { describe, expect, it } from "vitest";

import { deriveKey } from "./secret-box.js";
import { signInKeysFor, type SignInKeys } from "./sign-in-keys.js";

/*
 * The keys AMPM's sign-in derives (D-142, D-147) and the hotel form's two (D-189 §2): each one 32 bytes
 * from HKDF under its own label, in both identity branches, so a code or a mobile HMAC'd for one purpose
 * never matches under another. Built at run time, so no secret-looking literal sits in the repository.
 */

const ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
const OTHER_KEY = Buffer.alloc(32, 9).toString("base64");
const LOCAL_SECRET = "l".repeat(40);

function ampm(encryptionKey = ENCRYPTION_KEY): SignInKeys {
  return signInKeysFor({
    IDENTITY_PROVIDER: "ampm",
    AUTH_TOKEN_SECRET: "t".repeat(40),
    AUTH_ENCRYPTION_KEY: encryptionKey,
  });
}

/** The same after the key was changed: the one from before stays at hand. */
function changed(): SignInKeys {
  return signInKeysFor({
    IDENTITY_PROVIDER: "ampm",
    AUTH_TOKEN_SECRET: "u".repeat(40),
    AUTH_TOKEN_SECRET_BEFORE: "t".repeat(40),
    AUTH_ENCRYPTION_KEY: OTHER_KEY,
    AUTH_ENCRYPTION_KEY_NUMBER: 2,
    AUTH_ENCRYPTION_KEYS_BEFORE: [{ number: 1, key: ENCRYPTION_KEY }],
  });
}

function local(secret = LOCAL_SECRET): SignInKeys {
  return signInKeysFor({ IDENTITY_PROVIDER: "local", IDENTITY_LOCAL_SECRET: secret });
}

/** Every HMAC key the keys hold, by name. */
function hmacKeys(keys: SignInKeys): Record<string, Buffer> {
  return {
    recoveryKey: keys.recoveryKey.current,
    otpKey: keys.otpKey.current,
    hotelFormCode: keys.hotelFormCode.current,
    hotelFormAddress: keys.hotelFormAddress.current,
    guestLinks: keys.guestLinks.current,
  };
}

describe("signInKeysFor: the hotel form's keys (D-189 §2)", () => {
  it("derives the code and address keys from the encryption key under their own labels (ampm)", () => {
    const keys = ampm();
    expect(
      keys.hotelFormCode.current.equals(deriveKey(ENCRYPTION_KEY, "ampm/hotel-form-code")),
    ).toBe(true);
    expect(
      keys.hotelFormAddress.current.equals(deriveKey(ENCRYPTION_KEY, "ampm/hotel-form-address")),
    ).toBe(true);
  });

  it("derives them from the local secret under the same labels (local)", () => {
    const keys = local();
    expect(keys.hotelFormCode.current.equals(deriveKey(LOCAL_SECRET, "ampm/hotel-form-code"))).toBe(
      true,
    );
    expect(
      keys.hotelFormAddress.current.equals(deriveKey(LOCAL_SECRET, "ampm/hotel-form-address")),
    ).toBe(true);
  });

  it("derives the guests' links' key under a label of its own, in both (D-364)", () => {
    expect(ampm().guestLinks.current.equals(deriveKey(ENCRYPTION_KEY, "ampm/guest-links"))).toBe(
      true,
    );
    expect(local().guestLinks.current.equals(deriveKey(LOCAL_SECRET, "ampm/guest-links"))).toBe(
      true,
    );
  });

  it("seals the words of sent messages under a key of their own (D-439)", () => {
    for (const keys of [ampm(), local()]) {
      const sealed = keys.sentWords.seal("words");
      expect(keys.sentWords.open(sealed)).toBe("words");
      for (const other of [keys.box, keys.providerKeys]) expect(() => other.open(sealed)).toThrow();
    }
  });

  it.each([
    ["ampm", ampm],
    ["local", local],
  ] as const)(
    "keeps every HMAC key 32 bytes and distinct from the others (%s)",
    (_branch, keys) => {
      const all = Object.entries(hmacKeys(keys()));
      for (const [name, key] of all) expect(key, name).toHaveLength(32);
      const distinct = new Set(all.map(([, key]) => key.toString("hex")));
      expect(distinct.size).toBe(all.length);
    },
  );

  it("gives the same keys for the same secret and other keys for another, so a restart keeps codes", () => {
    expect(ampm().hotelFormCode.current.equals(ampm().hotelFormCode.current)).toBe(true);
    expect(ampm().hotelFormAddress.current.equals(ampm().hotelFormAddress.current)).toBe(true);
    expect(ampm().hotelFormCode.current.equals(ampm(OTHER_KEY).hotelFormCode.current)).toBe(false);
    expect(
      local().hotelFormAddress.current.equals(local("m".repeat(40)).hotelFormAddress.current),
    ).toBe(false);
  });
});

describe("signInKeysFor: after the key was changed (D-480)", () => {
  it("opens what every box had sealed, and seals with key 2", () => {
    const [before, after] = [ampm(), changed()];
    for (const box of ["box", "guestCodes", "providerKeys", "sentWords"] as const) {
      expect(after[box].open(before[box].seal("words")), box).toBe("words");
      expect(after[box].seal("words"), box).toMatch(/^k2\./);
    }
  });

  it("signs with the new key's own, and holds the same keys as before beside them", () => {
    const [before, after] = [ampm(), changed()];
    for (const [name, key] of Object.entries(hmacKeys(before))) {
      const ring = Object.entries(after).find(([one]) => one === name)?.[1];
      expect(ring.number, name).toBe(2);
      expect(ring.keyOf(1), name).toEqual(key);
      expect(ring.current, name).not.toEqual(key);
    }
  });

  it("takes a token from before, for as long as it lasts, and one from now", async () => {
    const [before, after] = [ampm(), changed()];
    const old = await before.tokens.mint("ampm:1", { expiresIn: "30d" });
    expect((await after.tokens.verifyAccessToken(old)).subject).toBe("ampm:1");
    const now = await after.tokens.mint("ampm:2");
    expect((await after.tokens.verifyAccessToken(now)).subject).toBe("ampm:2");
    await expect(before.tokens.verifyAccessToken(now)).rejects.toMatchObject({ status: 401 });
    const gone = await before.tokens.mint("ampm:1", { expiresIn: "-1s" });
    await expect(after.tokens.verifyAccessToken(gone)).rejects.toMatchObject({ status: 401 });
    const foreign = await local().tokens.mint("ampm:1");
    await expect(after.tokens.verifyAccessToken(foreign)).rejects.toMatchObject({ status: 401 });
  });
});
