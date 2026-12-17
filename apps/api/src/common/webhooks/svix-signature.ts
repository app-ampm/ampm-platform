import { createHmac, timingSafeEqual } from "node:crypto";

/** How far a signed timestamp may be from now, either way, before the request is refused (replay). */
export const SVIX_TOLERANCE_SECONDS = 5 * 60;

/** The three headers a Svix-signed webhook carries (Resend's, D-213). */
export interface SvixHeaders {
  readonly id: string | undefined;
  readonly timestamp: string | undefined;
  readonly signature: string | undefined;
}

/** The HMAC key: the secret after its `whsec_` prefix, base64-decoded. */
function keyOf(secret: string): Buffer {
  return Buffer.from(
    secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret,
    "base64",
  );
}

/** Whether two base64 signatures are the same bytes, in constant time. */
function sameSignature(expected: Buffer, candidate: string): boolean {
  const given = Buffer.from(candidate, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Verifies a Svix-signed webhook over its raw bytes (Resend's bounces and complaints, D-213): the
 * HMAC-SHA256, under the base64 key after `whsec_`, of `<svix-id>.<svix-timestamp>.<raw body>`, against
 * any `v1,<base64>` entry of the space-separated `svix-signature` header, with the timestamp within
 * five minutes of now. Anything missing or malformed is a refusal, never an exception.
 *
 * @example
 * if (!verifySvixSignature(secret, headers, req.rawBody, new Date())) throw errors.unauthenticated();
 */
export function verifySvixSignature(
  secret: string,
  headers: SvixHeaders,
  rawBody: Buffer,
  now: Date,
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now.getTime() / 1000 - Number(timestamp)) > SVIX_TOLERANCE_SECONDS) return false;
  const expected = createHmac("sha256", keyOf(secret))
    .update(`${id}.${timestamp}.`)
    .update(rawBody)
    .digest();
  return signature
    .split(" ")
    .map((entry) => entry.split(","))
    .some(
      ([version, value]) =>
        version === "v1" && value !== undefined && sameSignature(expected, value),
    );
}
