import { pipeline } from "node:stream/promises";

import type { Response } from "express";

import type { OpenedObject } from "../storage/storage.types.js";

/** A file as a byte route serves it: one from the store, opened, or one made for this answer. */
export interface ServedFile {
  readonly content: Buffer | OpenedObject;
  /** The type detected from the bytes at upload, never the one the uploader declared. */
  readonly mimeType: string;
  /** A fixed, PII-free name with the detected extension. */
  readonly fileName: string;
  /** The route's own caching. */
  readonly cacheControl: string;
}

/** The raster images a browser shows inline: in a sandbox, so even a crafted one runs nothing. */
const RASTER_IMAGES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * Serves a stored file restrictively (D-187 §5; plan §4.5, "Serving outsiders' files"): files come from
 * outside AMPM onto the origin where the portal keeps staff and client tokens. So a file goes out under
 * its detected type with nosniff; with a policy under which it loads and runs nothing
 * (`default-src 'none'`), sandboxed when it is a raster image (a PDF is not sandboxed until HF-G11 checks
 * each browser's viewer; its scripts are refused at upload); to same-site pages only; and inline only
 * when it is a PDF or a raster image, every other type (Office files, videos) as a download. A video
 * is also served in the pieces a player asks for (D-248). A stored file is never read whole: it goes out as fast as it
 * is taken, a few kilobytes at a time (D-460).
 *
 * @example
 * await sendFile(res, { ...blob, cacheControl: "private, no-store" }); // blob: content, mimeType, fileName
 */
export async function sendFile(res: Response, file: ServedFile): Promise<void> {
  const raster = RASTER_IMAGES.has(file.mimeType);
  const inline = raster || file.mimeType === "application/pdf";
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    raster ? "default-src 'none'; sandbox" : "default-src 'none'",
  );
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader(
    "Content-Disposition",
    `${inline ? "inline" : "attachment"}; filename="${file.fileName}"`,
  );
  res.setHeader("Cache-Control", file.cacheControl);
  if (Buffer.isBuffer(file.content)) {
    res.send(file.content);
    return;
  }
  await sendStored(res, file.content, file.mimeType.startsWith("video/"));
}

async function sendStored(res: Response, object: OpenedObject, isVideo: boolean): Promise<void> {
  try {
    if (object.version !== null) res.setHeader("ETag", `W/"${object.version}"`);
    const piece = isVideo ? pieceOf(res, object.size) : null;
    if (piece === "past the end") {
      res.setHeader("Content-Range", `bytes */${object.size}`);
      res.status(416).end();
      return;
    }
    if (piece) {
      res.status(206);
      res.setHeader("Content-Range", `bytes ${piece.start}-${piece.end}/${object.size}`);
    } else if (res.req.fresh) {
      // The copy the browser kept is this one.
      res.status(304).end();
      return;
    }
    res.setHeader("Content-Length", piece ? piece.end - piece.start + 1 : object.size);
    if (res.req.method === "HEAD") {
      res.end();
      return;
    }
    await pipeline(object.read(piece ?? undefined), res);
  } catch (error) {
    // Somebody who closes the page, or scrolls past a picture before it comes, is no fault.
    if (!isGone(error)) throw error;
  } finally {
    await object.close();
  }
}

/** What Node calls an answer whose reader left: halfway, before it began, and in between. */
const GONE: ReadonlySet<unknown> = new Set([
  "ERR_STREAM_PREMATURE_CLOSE",
  "ERR_STREAM_UNABLE_TO_PIPE",
  "ERR_STREAM_DESTROYED",
]);

const isGone = (error: unknown): boolean =>
  error instanceof Error && "code" in error && GONE.has(error.code);

/**
 * The one byte range of a video the player asks for (206), or null for all of it: Safari and iPhones play a video only
 * from a server that answers ranges, and every browser needs them to skip ahead. Several ranges at once, a malformed
 * one, or one tied to an earlier copy (If-Range) get the whole file, as HTTP allows.
 */
function pieceOf(
  res: Response,
  size: number,
): { readonly start: number; readonly end: number } | "past the end" | null {
  res.setHeader("Accept-Ranges", "bytes");
  const ranges = res.req.headers["if-range"] ? undefined : res.req.range(size);
  if (ranges === -1) return "past the end";
  if (!Array.isArray(ranges) || ranges.type !== "bytes") return null;
  const [only, another] = ranges;
  return only && !another ? { start: only.start, end: only.end } : null;
}
