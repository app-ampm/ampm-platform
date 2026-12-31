import { z } from "zod";

import type { EnvFields } from "./env.fields.js";

/*
 * AMPM's own keys and how each is changed without anybody noticing (D-480): the new one goes to work, and the one before
 * it stays at hand for what it signed or sealed. `deploy/app-ampmverse/prod-secrets.sh renew` writes these settings, and
 * `infra/runbooks/secrets.md` has the steps.
 */

const SECRET_CHARS = 32;
const HIGHEST_NUMBER = 9999;

const isEncryptionKey = (value: string): boolean => Buffer.from(value, "base64").length === 32;

const encryptionKey = z.string().refine(isEncryptionKey, {
  message: "must be base64 of exactly 32 bytes (openssl rand -base64 32)",
});

/** `1:<key> 2:<key>`: the number and the base64 of each. What is wrong is said without the value. */
const keysBefore = z
  .string()
  .transform((value) => value.split(/\s+/).filter((part) => part !== ""))
  .refine((parts) => parts.every((part) => /^[1-9]\d{0,3}:/.test(part)), {
    message: "must be a number, a colon and the key, for each one, with a space between them",
  })
  .transform((parts) =>
    parts.map((part) => {
      const colon = part.indexOf(":");
      return { number: Number(part.slice(0, colon)), key: part.slice(colon + 1) };
    }),
  )
  .refine((keys) => keys.every(({ key }) => isEncryptionKey(key)), {
    message: "every key must be base64 of exactly 32 bytes",
  });

const signingSecret = z.string().min(SECRET_CHARS);

export const keyFields = {
  /** Signs the access tokens the `ampm` provider mints (HS256). Changing it alone signs everyone out. */
  AUTH_TOKEN_SECRET: signingSecret.optional(),
  /** The one before it, whose tokens still hold until they run out: thirty days at most. */
  AUTH_TOKEN_SECRET_BEFORE: signingSecret.optional(),
  /**
   * Base64 of 32 random bytes: encrypts the staff's authenticator secrets and the providers' keys at rest (AES-256-GCM),
   * and is what the keys of `SignInKeys` are derived from. Never changed alone: its number goes up by one, and the key
   * before it goes to `AUTH_ENCRYPTION_KEYS_BEFORE`, or nothing it sealed can be opened.
   */
  AUTH_ENCRYPTION_KEY: encryptionKey.optional(),
  AUTH_ENCRYPTION_KEY_NUMBER: z.coerce.number().int().min(1).max(HIGHEST_NUMBER).default(1),
  AUTH_ENCRYPTION_KEYS_BEFORE: keysBefore.default([]),
  /** Signs the addresses of files in the local store, which open for 15 minutes; and the one before it. */
  MEDIA_SIGNING_SECRET: signingSecret.optional(),
  MEDIA_SIGNING_SECRET_BEFORE: signingSecret.optional(),
};

type Keys = Pick<EnvFields, keyof typeof keyFields>;

/** A key that stays at hand is another than the one in use, under a number of its own, and there is one in use. */
export function keyIssues(value: Keys): { path: string[]; message: string }[] {
  const before = value.AUTH_ENCRYPTION_KEYS_BEFORE;
  const path = ["AUTH_ENCRYPTION_KEYS_BEFORE"];
  const issues: { path: string[]; message: string }[] = [];
  const numbers = [value.AUTH_ENCRYPTION_KEY_NUMBER, ...before.map(({ number }) => number)];
  if (new Set(numbers).size < numbers.length) {
    const message = "every key needs a number of its own, and none AUTH_ENCRYPTION_KEY_NUMBER";
    issues.push({ path, message });
  }
  const keys = [value.AUTH_ENCRYPTION_KEY, ...before.map(({ key }) => key)];
  if (new Set(keys).size < keys.length) issues.push({ path, message: "a key is there twice" });
  for (const name of ["AUTH_TOKEN_SECRET", "MEDIA_SIGNING_SECRET"] as const) {
    const old = value[`${name}_BEFORE`];
    if (old === undefined) continue;
    if (!value[name] || value[name] === old) {
      issues.push({
        path: [`${name}_BEFORE`],
        message: `is another than ${name}, which is set too`,
      });
    }
  }
  return issues;
}
