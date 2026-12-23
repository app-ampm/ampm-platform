import { z } from "zod";

/*
 * AMPM's own check on the public forms (D-334): the page asks for a challenge when Cloudflare Turnstile
 * fails, cannot load or stalls, solves it, and sends the answer as the form's `botToken` instead of a
 * Turnstile pass. The site and the API share the shape of the answer, so it is kept here.
 */

/** Marks a `botToken` as an answer to AMPM's own challenge; Turnstile's passes never start with it. */
export const OWN_CHECK_PREFIX = "ampm.";

/** The widget actions and Turnstile's error codes: at most 32 letters, digits, `_` and `-`. */
const shortCode = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/);

/** Asks for a challenge: the action the form's check is for, and why Turnstile did not do it (logged). */
export const botCheckChallengeRequest = z.strictObject({
  action: shortCode.optional(),
  reason: shortCode.optional(),
});
export type BotCheckChallengeRequest = z.infer<typeof botCheckChallengeRequest>;

/**
 * A challenge: find an `answer` whose SHA-256 with it starts with `bits` zero bits. Its life is told as a
 * length of time, never a moment, since a wrong clock is one of the reasons Turnstile fails.
 */
export const botCheckChallenge = z.object({
  challenge: z.string().min(1).max(1024),
  bits: z.number().int().min(1).max(24),
  expiresInSeconds: z.number().int().positive(),
});
export type BotCheckChallenge = z.infer<typeof botCheckChallenge>;

/**
 * What is hashed for an answer.
 *
 * @example
 * ownCheckInput("abc.sig", 7); // "abc.sig.7"
 */
export function ownCheckInput(challenge: string, answer: number): string {
  return `${challenge}.${answer}`;
}

/**
 * The `botToken` that carries an answer.
 *
 * @example
 * ownCheckToken("abc.sig", 7); // "ampm.abc.sig.7"
 */
export function ownCheckToken(challenge: string, answer: number): string {
  return `${OWN_CHECK_PREFIX}${ownCheckInput(challenge, answer)}`;
}

/**
 * How many zero bits a hash starts with.
 *
 * @example
 * leadingZeroBits(new Uint8Array([0, 0b0001_0000])); // 11
 */
export function leadingZeroBits(hash: Uint8Array): number {
  const first = hash.findIndex((byte) => byte !== 0);
  if (first === -1) return hash.length * 8;
  // clz32 counts from bit 32; a byte's own zeros are what is left after the 24 above it.
  return first * 8 + Math.clz32(hash[first] ?? 0) - 24;
}
