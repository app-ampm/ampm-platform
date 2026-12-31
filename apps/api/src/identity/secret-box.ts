import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

import type { KeyRing } from "./key-ring.js";

const IV_BYTES = 12;
const TAG_BYTES = 16;
/** `v1.` is key 1 and `k2.` key 2: the first values were sealed before the keys had numbers, and stay as they are. */
const SEALED = /^(?:v1|k([1-9]\d{0,3}))\.([A-Za-z0-9_-]+)$/;

const markOf = (number: number): string => (number === 1 ? "v1." : `k${number}.`);

/** The number of the key a value was sealed with, and what was sealed. */
function read(sealed: string): { readonly number: number; readonly raw: Buffer } {
  const [, number, body] = SEALED.exec(sealed) ?? [];
  if (!body) throw new Error("unknown secret format");
  return { number: Number(number ?? 1), raw: Buffer.from(body, "base64url") };
}

/**
 * Encrypts small secrets at rest (the staff authenticator secrets, D-142) with AES-256-GCM: the key's mark, then
 * base64url(iv | tag | ciphertext). It seals with the key in use and opens with whichever key of the ring the value names
 * (D-480). A tampered or foreign value fails to open.
 *
 * @example
 * const box = new SecretBox(KeyRing.of(key));
 * const stored = box.seal(secret); // later: box.open(stored) === secret
 */
export class SecretBox {
  /** How a value sealed with the key in use begins. */
  readonly mark: string;

  constructor(private readonly keys: KeyRing) {
    if (keys.all.some(({ key }) => key.length !== 32)) {
      throw new Error("SecretBox needs 32-byte keys");
    }
    this.mark = markOf(keys.number);
  }

  /** The number of the key in use. */
  get number(): number {
    return this.keys.number;
  }

  seal(plain: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.keys.current, iv);
    const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    return this.mark + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
  }

  open(sealed: string): string {
    const { number, raw } = read(sealed);
    const key = this.keys.keyOf(number);
    if (!key) throw new Error(`sealed with key ${number}, which is not at hand`);
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, IV_BYTES));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
  }
}

/** A key from its base64 form (AUTH_ENCRYPTION_KEY); must decode to exactly 32 bytes. */
export function keyFromBase64(value: string): Buffer {
  return Buffer.from(value, "base64");
}

/**
 * A key derived from another secret for one purpose (HKDF-SHA256). The local development provider has
 * no AUTH_ENCRYPTION_KEY, so it derives one from its token secret under its own label.
 */
export function deriveKey(secret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "ampm", purpose, 32));
}
