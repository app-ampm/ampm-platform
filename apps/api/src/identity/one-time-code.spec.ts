import { describe, expect, it } from "vitest";

import { KeyRing } from "./key-ring.js";
import {
  generateOneTimeCode,
  hashOneTimeCode,
  ONE_TIME_CODE_TTL_MS,
  oneTimeCodeMatches,
} from "./one-time-code.js";
import { signInKeysFor } from "./sign-in-keys.js";

const KEY = KeyRing.of(Buffer.alloc(32, 7));
const OTHER_KEY = KeyRing.of(Buffer.alloc(32, 9));

describe("one-time codes (D-147)", () => {
  it("are six digits, leading zeros kept, and live five minutes", () => {
    for (let i = 0; i < 50; i += 1) expect(generateOneTimeCode()).toMatch(/^\d{6}$/);
    expect(ONE_TIME_CODE_TTL_MS).toBe(300_000);
  });

  it("are kept as an HMAC bound to the account and the key", () => {
    const hash = hashOneTimeCode("user-1", "012345", KEY);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("012345");
    expect(hashOneTimeCode("user-2", "012345", KEY)).not.toBe(hash);
    expect(hashOneTimeCode("user-1", "012345", OTHER_KEY)).not.toBe(hash);
  });

  it("match only the right code for the right account", () => {
    const stored = hashOneTimeCode("user-1", "654321", KEY);
    expect(oneTimeCodeMatches("user-1", "654321", stored, KEY)).toBe(true);
    expect(oneTimeCodeMatches("user-1", "654320", stored, KEY)).toBe(false);
    expect(oneTimeCodeMatches("user-2", "654321", stored, KEY)).toBe(false);
    expect(oneTimeCodeMatches("user-1", "654321", "not-a-hash", KEY)).toBe(false);
  });

  it("still match when the key was changed after they were sent, and are kept under the new one (D-480)", () => {
    const changed = new KeyRing({ number: 2, key: OTHER_KEY.current }, KEY.all);
    const sent = hashOneTimeCode("user-1", "654321", KEY);
    expect(oneTimeCodeMatches("user-1", "654321", sent, changed)).toBe(true);
    expect(oneTimeCodeMatches("user-1", "654320", sent, changed)).toBe(false);
    expect(hashOneTimeCode("user-1", "654321", changed)).toBe(
      hashOneTimeCode("user-1", "654321", OTHER_KEY),
    );
  });
});

describe("one-time codes bound to a hotel-form challenge (D-189 §2)", () => {
  const keys = signInKeysFor({ IDENTITY_PROVIDER: "local", IDENTITY_LOCAL_SECRET: "l".repeat(40) });
  const CHALLENGE = "0196a0b0-0000-7000-8000-00000000c001";
  const OTHER_CHALLENGE = "0196a0b0-0000-7000-8000-00000000c002";

  it("match only on their own challenge, under the hotel form's code key", () => {
    const stored = hashOneTimeCode(CHALLENGE, "007341", keys.hotelFormCode);
    expect(oneTimeCodeMatches(CHALLENGE, "007341", stored, keys.hotelFormCode)).toBe(true);
    expect(oneTimeCodeMatches(OTHER_CHALLENGE, "007341", stored, keys.hotelFormCode)).toBe(false);
  });

  it("never match under the clients' code key, nor a client's code under the form's", () => {
    const formCode = hashOneTimeCode(CHALLENGE, "007341", keys.hotelFormCode);
    expect(oneTimeCodeMatches(CHALLENGE, "007341", formCode, keys.otpKey)).toBe(false);
    const clientCode = hashOneTimeCode(CHALLENGE, "007341", keys.otpKey);
    expect(oneTimeCodeMatches(CHALLENGE, "007341", clientCode, keys.hotelFormCode)).toBe(false);
  });
});
