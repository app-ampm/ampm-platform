import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

import type { KeyRing } from "./key-ring.js";

/*
 * One-time codes: six digits from the CSPRNG, kept at rest only as an HMAC-SHA256 under a server key and
 * bound to what they are for: a client's account (D-147, `SignInKeys.otpKey`), a hotel-form code
 * challenge (D-189 §2, `SignInKeys.hotelFormCode`) or a request for the demo (D-442, `SignInKeys.demoRequestCode`). Six digits are a million guesses, so a plain hash of a
 * leaked row could be reversed in a moment; the keyed HMAC cannot be without the key, and a code never
 * matches another account's or another challenge's, nor under another purpose's key.
 */

/** How long a code stays valid. */
export const ONE_TIME_CODE_TTL_MS = 5 * 60 * 1000;

/** A fresh six-digit code, leading zeros kept. */
export function generateOneTimeCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * The code's at-rest form, bound to the id it was issued for (an account's or a challenge's).
 *
 * @example
 * hashOneTimeCode(challenge.id, code, keys.hotelFormCode); // 64 hex characters
 */
export const hashOneTimeCode = (boundId: string, code: string, keys: KeyRing): string =>
  hashWith(keys.current, boundId, code).toString("hex");

const hashWith = (key: Buffer, boundId: string, code: string): Buffer =>
  createHmac("sha256", key).update(`${boundId}:${code}`).digest();

/**
 * Whether a typed code is the one stored for this id, compared in constant time. A code sent just before the key was
 * changed is still right (D-480).
 */
export function oneTimeCodeMatches(
  boundId: string,
  code: string,
  storedHash: string,
  keys: KeyRing,
): boolean {
  const stored = Buffer.from(storedHash, "hex");
  return keys.all.some(({ key }) => {
    const expected = hashWith(key, boundId, code);
    return stored.length === expected.length && timingSafeEqual(stored, expected);
  });
}
