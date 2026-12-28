import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "sha256=";
const SIGNATURE = /^sha256=[0-9a-f]{64}$/i;

/** Whether a header can be a signature of Meta's at all, for a route that asks before it reads a big body. */
export const isMetaSignature = (header: string | undefined): header is string =>
  header !== undefined && SIGNATURE.test(header);

/**
 * Verifies a webhook of Meta's over its raw bytes (D-439): `X-Hub-Signature-256` is `sha256=` and the HMAC-SHA256 of the
 * body in hex, under the app's secret. Anything missing or malformed is a refusal, never an exception. Meta signs no time,
 * so a repeated request passes: what it reports is applied once whatever arrives.
 *
 * @example
 * if (!verifyMetaSignature(secret, header, rawBody)) throw errors.unauthenticated();
 */
export function verifyMetaSignature(
  appSecret: string,
  header: string | undefined,
  rawBody: Buffer,
): boolean {
  if (!isMetaSignature(header)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return timingSafeEqual(Buffer.from(header.slice(PREFIX.length), "hex"), expected);
}

/**
 * Whether the word Meta sent is the one AMPM gave it, in a time that says nothing about how much of it was right.
 *
 * @example
 * if (!isSameToken(saved, query["hub.verify_token"])) throw errors.unauthenticated();
 */
export function isSameToken(saved: string, given: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(saved), digest(given));
}
