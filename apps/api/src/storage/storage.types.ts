/**
 * The object-store seam (feature 9.3, AC-20). One adapter interface, one implementation behind it, a
 * dev/local implementation and (from feature 6.4) the Mumbai S3 bucket + CDN — api.md's integration rule.
 * Business logic never touches a bucket SDK; it depends on this port. Files are never public paths: a
 * download is reached only through a short-lived signed URL this port mints and verifies (security.md).
 */

import type { Readable } from "node:stream";

/** A time-boxed, tamper-evident link to one object (never a permanent path; AC-20, 15-minute default). */
export interface SignedUrl {
  /** The URL the client fetches — relative to the API origin for the local store, absolute for a CDN. */
  readonly url: string;
  readonly expiresAt: Date;
}

/** An object to send on: its size, and its bytes a little at a time. Whoever opens one closes it, read or not. */
export interface OpenedObject {
  readonly size: number;
  /** Differs once the object's bytes do, for a browser that kept a copy; null where no copy may be kept. */
  readonly version: string | null;
  /** The bytes from `start` to `end`, both included; all of them without a range. Once only. */
  read(range?: { readonly start: number; readonly end: number }): Readable;
  close(): Promise<void>;
}

export interface StorageAdapter {
  /** Writes the object's bytes under `key`, creating the container as needed. Overwrites an existing key. */
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Reads the object's bytes, all at once, for work on them; throws `notFound` when the key is absent. */
  getObject(key: string): Promise<Buffer>;
  /** Opens the object to send it to somebody (`sendFile`); throws `notFound`, or 503 when too many are open. */
  openObject(key: string): Promise<OpenedObject>;
  /** Removes the object; a missing key is a no-op so a re-run is idempotent. */
  deleteObject(key: string): Promise<void>;
  /** A signed URL to download `key`, valid for `ttlSeconds` — the only way bytes leave the store (AC-20). */
  signDownloadUrl(key: string, ttlSeconds: number): SignedUrl;
  /** Whether files can be read and written now, for the health check; it writes none. */
  isReady(): Promise<boolean>;
  /** Verifies a signed-download request: `key`-bound, not past `expiresAtEpoch`, signature intact. */
  verifyDownload(key: string, expiresAtEpoch: number, signature: string): boolean;
}

export const STORAGE_ADAPTER = Symbol("STORAGE_ADAPTER");

/**
 * The restricted store (security.md; D-392), a `StorageAdapter` for identity documents alone, or null where it is not
 * set up. Nothing falls back to the ordinary store.
 */
export const RESTRICTED_STORE = Symbol("RESTRICTED_STORE");
