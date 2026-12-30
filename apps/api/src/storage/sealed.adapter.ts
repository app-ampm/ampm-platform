import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Readable } from "node:stream";

import type { OpenedObject, SignedUrl, StorageAdapter } from "./storage.types.js";

/** Says how the rest was sealed, so that another way can be told from this one later. */
const MARK = Buffer.from("AMPMSEAL1");
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEAD_BYTES = MARK.length + IV_BYTES + TAG_BYTES;

/**
 * A store that keeps nothing it can read: every object is sealed with AES-256-GCM under one key before the store beneath
 * it sees a byte, and opened on its way back (security.md, the restricted store; D-392). An object is sealed to its own
 * place, so one that was changed, or put in another's, does not open. It makes no link of its own: the API reads what is
 * in it for somebody it has checked.
 *
 * @example
 * new SealedStorageAdapter(new LocalStorageAdapter(dir, "", true), Buffer.from(key, "base64"));
 */
export class SealedStorageAdapter implements StorageAdapter {
  constructor(
    private readonly inner: StorageAdapter,
    private readonly key: Buffer,
  ) {
    if (key.length !== 32) throw new Error("A sealed store needs a 32-byte key");
  }

  async putObject(key: string, body: Buffer, _contentType: string): Promise<void> {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv).setAAD(Buffer.from(key));
    const sealed = Buffer.concat([cipher.update(body), cipher.final()]);
    const object = Buffer.concat([MARK, iv, cipher.getAuthTag(), sealed]);
    await this.inner.putObject(key, object, "application/octet-stream");
  }

  async getObject(key: string): Promise<Buffer> {
    const object = await this.inner.getObject(key);
    if (object.length < HEAD_BYTES || !object.subarray(0, MARK.length).equals(MARK)) {
      throw new Error("An object of the sealed store is not sealed");
    }
    const iv = object.subarray(MARK.length, MARK.length + IV_BYTES);
    const tag = object.subarray(MARK.length + IV_BYTES, HEAD_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", this.key, iv, { authTagLength: TAG_BYTES })
      .setAAD(Buffer.from(key))
      .setAuthTag(tag);
    return Buffer.concat([decipher.update(object.subarray(HEAD_BYTES)), decipher.final()]);
  }

  /** Whole, as the seal can only be checked over all of it, and nothing goes out before it is. No copy may be kept. */
  async openObject(key: string): Promise<OpenedObject> {
    const bytes = await this.getObject(key);
    return {
      size: bytes.length,
      version: null,
      read: ({ start, end } = { start: 0, end: bytes.length - 1 }) =>
        Readable.from([bytes.subarray(start, end + 1)]),
      close: () => Promise.resolve(),
    };
  }

  deleteObject(key: string): Promise<void> {
    return this.inner.deleteObject(key);
  }

  isReady(): Promise<boolean> {
    return this.inner.isReady();
  }

  signDownloadUrl(): SignedUrl {
    throw new Error("The sealed store hands out no links");
  }

  verifyDownload(): boolean {
    return false;
  }
}
