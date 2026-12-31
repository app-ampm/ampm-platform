import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  access,
  constants,
  mkdir,
  open,
  readFile,
  rename,
  rm,
  writeFile,
  type FileHandle,
} from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

import { errors } from "@ampm/core";

import type { OpenedObject, SignedUrl, StorageAdapter } from "./storage.types.js";

/** The download route the signed URL points at; the media download controller serves it (feature 9.3). */
const DOWNLOAD_PATH = "/media/blob";

/**
 * Files being sent at once. Each holds one of the process's open files and some 64 KB, never the file, so this only keeps
 * a flood of downloads from using up what the rest of the API opens.
 */
export const OPEN_FILES_MAX = 256;
const RETRY_AFTER_SECONDS = 5;

/** A file keeps one address for this long, so a browser that has it doesn't fetch it again with every answer. */
const ADDRESS_WINDOW_SECONDS = 300;

/**
 * The development and staging object store (feature 9.3): bytes on the local filesystem under a base
 * directory, downloads behind an HMAC-signed, expiring URL served by the API itself (no CDN in dev).
 * Production is refused in env.ts (the C1 pattern); the S3 bucket + CDN is feature 6.4. The signing key
 * is media's own (security.md three-key rule); an empty key is only ever reached in local dev.
 */
export class LocalStorageAdapter implements StorageAdapter {
  private openFiles = 0;

  constructor(
    private readonly baseDir: string,
    private readonly signingSecret: string,
    /** Its folders and files are the API's own user's alone, as the store of identity documents wants (D-392). */
    private readonly isPrivate = false,
    /** The signing secret before this one, whose links still open for the minutes they have left (D-480). */
    private readonly secretBefore?: string,
  ) {}

  /**
   * Every write is a new file renamed over the key, never a rewrite of the old one. The nightly media
   * snapshots hard-link the live files (deploy/app-ampmverse/backup-media.sh, D-177), so rewriting a file
   * in place would change the copy every snapshot shares, and a crash mid-write would truncate it in all
   * of them; a reader mid-download keeps the file it opened. The temporary sibling sits in the key's own
   * directory, so the rename stays on one filesystem and is atomic. Media originals, their
   * copies and documents are all written here.
   */
  async putObject(key: string, body: Buffer, _contentType: string): Promise<void> {
    const path = this.resolveKey(key);
    await mkdir(dirname(path), { recursive: true, ...(this.isPrivate && { mode: 0o700 }) });
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, body, { flag: "wx", ...(this.isPrivate && { mode: 0o600 }) });
      await rename(temporary, path);
    } catch (error) {
      // Best effort: the write's own error is the one to pass on.
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async getObject(key: string): Promise<Buffer> {
    try {
      return await readFile(this.resolveKey(key));
    } catch {
      throw errors.notFound();
    }
  }

  async openObject(key: string): Promise<OpenedObject> {
    if (this.openFiles >= OPEN_FILES_MAX) {
      throw errors.unavailable(
        "AMPM is very busy right now. Try again in a moment.",
        RETRY_AFTER_SECONDS,
      );
    }
    this.openFiles += 1;
    let file: FileHandle | undefined;
    try {
      file = await open(this.resolveKey(key), "r");
      const { size, mtimeMs } = await file.stat();
      const version = `${size.toString(16)}-${Math.trunc(mtimeMs).toString(16)}`;
      return this.opened(file, { size, version });
    } catch {
      this.openFiles -= 1;
      await file?.close();
      throw errors.notFound();
    }
  }

  private opened(file: FileHandle, of: Pick<OpenedObject, "size" | "version">): OpenedObject {
    let isOpen = true;
    return {
      ...of,
      read: (range) => file.createReadStream(range),
      close: async () => {
        if (isOpen) this.openFiles -= 1;
        isOpen = false;
        await file.close();
      },
    };
  }

  async deleteObject(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }

  /** Makes the folder as the first write would. One that is not mounted or not the API's own cannot be written to. */
  async isReady(): Promise<boolean> {
    try {
      await mkdir(this.baseDir, { recursive: true, ...(this.isPrivate && { mode: 0o700 }) });
      await access(this.baseDir, constants.R_OK | constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The expiry is brought forward to a full five minutes, so links to one file made in the same five minutes are the
   * same link (D-467). None is valid for longer than asked for.
   */
  signDownloadUrl(key: string, ttlSeconds: number): SignedUrl {
    const latest = Math.floor(Date.now() / 1000) + ttlSeconds;
    const expiresAtEpoch =
      ttlSeconds > 2 * ADDRESS_WINDOW_SECONDS ? latest - (latest % ADDRESS_WINDOW_SECONDS) : latest;
    const signature = this.sign(key, expiresAtEpoch, this.signingSecret);
    const query = `key=${encodeURIComponent(key)}&exp=${expiresAtEpoch}&sig=${signature}`;
    return { url: `${DOWNLOAD_PATH}?${query}`, expiresAt: new Date(expiresAtEpoch * 1000) };
  }

  verifyDownload(key: string, expiresAtEpoch: number, signature: string): boolean {
    if (!Number.isSafeInteger(expiresAtEpoch) || expiresAtEpoch * 1000 <= Date.now()) return false;
    const given = Buffer.from(signature);
    const { signingSecret, secretBefore } = this;
    const secrets = secretBefore === undefined ? [signingSecret] : [signingSecret, secretBefore];
    return secrets.some((secret) => {
      const want = Buffer.from(this.sign(key, expiresAtEpoch, secret));
      // Length-check first: timingSafeEqual throws on unequal lengths.
      return given.length === want.length && timingSafeEqual(given, want);
    });
  }

  private sign(key: string, expiresAtEpoch: number, secret: string): string {
    return createHmac("sha256", secret).update(`${key}.${expiresAtEpoch}`).digest("hex");
  }

  /** Resolves `key` under the base directory and rejects any traversal outside it (`..`, absolute keys). */
  private resolveKey(key: string): string {
    const path = resolve(this.baseDir, key);
    const root = resolve(this.baseDir);
    // Keys are server-generated and downloads are HMAC-verified, so a traversal here is an invariant
    // breach or an attack, not user input — a plain throw, never a 400.
    if (path !== root && !path.startsWith(root + sep)) throw new Error("invalid storage key");
    return join(path);
  }
}
