import sharp from "sharp";

import type { StorageAdapter } from "../../storage/storage.types.js";
import { makeCopies, storeCopies, type CopyKeys } from "../media/photo-copies.js";

/** AMPM's own drawings are small and hold nothing of anybody's, so they don't wait in the uploads' queue. */
const DRAWINGS = {
  copy: (drawing: Buffer, edge: number) =>
    sharp(drawing).resize(edge, edge, { fit: "inside" }).webp().toBuffer(),
};

/**
 * Keeps one of AMPM's own drawings as an uploaded photo is kept: the file, and the copies the pages show.
 *
 * @example
 * const kept = await keepDrawing(storage, storageKey, svg); // what the photo's row says of its files
 */
export async function keepDrawing(
  storage: StorageAdapter,
  storageKey: string,
  svg: string,
): Promise<CopyKeys & { readonly sizeBytes: number }> {
  const original = await sharp(Buffer.from(svg)).jpeg().toBuffer();
  await storage.putObject(storageKey, original, "image/jpeg");
  const keys = await storeCopies(storage, storageKey, await makeCopies(DRAWINGS, original));
  return { ...keys, sizeBytes: original.length };
}
