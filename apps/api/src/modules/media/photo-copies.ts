import type { ImageProcessor } from "../../storage/image.processor.js";
import type { StorageAdapter } from "../../storage/storage.types.js";

/*
 * What the pages show of a photo (AC-24.1, D-469): copies of it in three sizes, all WebP whatever the photo came as, at
 * about half the weight of the same copy as a JPEG. They are made and stored together, so where one is, all three are.
 */

/** The longest edge of each copy: a photo by itself, one among others or on a phone, one in a list. */
const COPY_EDGES = { web: 1600, medium: 800, thumbnail: 400 } as const;

type CopySize = keyof typeof COPY_EDGES;
export type PhotoCopies = Readonly<Record<CopySize, Buffer>>;

/** What a photo's row says of its copies. SECRET: for signing, never answered. */
export interface CopyKeys {
  readonly webKey: string;
  readonly thumbnailKey: string;
}

// A copy's key is a SIBLING of the original's (a suffix, not a child path): the original is a stored object, so on a
// filesystem a child would ask for a folder where that file is.
const ENDINGS = { web: ".web.webp", medium: ".medium.webp", thumbnail: ".thumb.webp" } as const;
/** The two copies a photo had before (until D-469), in its own format. */
const OLD_ENDINGS = [".web", ".thumb"];

const WEBP = "image/webp";

/** The keys a photo's row keeps for its copies. */
export const copyKeysOf = (storageKey: string): CopyKeys => ({
  webKey: `${storageKey}${ENDINGS.web}`,
  thumbnailKey: `${storageKey}${ENDINGS.thumbnail}`,
});

export const oldCopiesOf = (storageKey: string): string[] =>
  OLD_ENDINGS.map((ending) => `${storageKey}${ending}`);

/** Every file a photo has or had beside its original; removing one that isn't there does nothing. */
export const everyCopyOf = (storageKey: string): string[] => [
  ...Object.values(ENDINGS).map((ending) => `${storageKey}${ending}`),
  ...oldCopiesOf(storageKey),
];

/** The middle copy's key, by the large one's, which is the one on the row; the large one's own for a photo without. */
export const mediumKeyOf = (webKey: string): string =>
  webKey.endsWith(ENDINGS.web)
    ? `${webKey.slice(0, -ENDINGS.web.length)}${ENDINGS.medium}`
    : webKey;

/** The key to look a file up by: the middle copy is found by the large one's. */
export const rowKeyOf = (key: string): string =>
  key.endsWith(ENDINGS.medium) ? `${key.slice(0, -ENDINGS.medium.length)}${ENDINGS.web}` : key;

/** What a stored file is sent as: a copy is WebP, anything else what the original is. */
export const mimeTypeOf = (key: string, original: string): string =>
  Object.values(ENDINGS).some((ending) => key.endsWith(ending)) ? WEBP : original;

/** Makes the copies from `photo`, one after the other: the process works on one image at a time (D-187). */
export async function makeCopies(
  images: Pick<ImageProcessor, "copy">,
  photo: Buffer,
): Promise<PhotoCopies> {
  const web = await images.copy(photo, COPY_EDGES.web);
  const medium = await images.copy(photo, COPY_EDGES.medium);
  const thumbnail = await images.copy(photo, COPY_EDGES.thumbnail);
  return { web, medium, thumbnail };
}

/** Stores a photo's copies beside it; answers what its row says of them. */
export async function storeCopies(
  storage: StorageAdapter,
  storageKey: string,
  copies: PhotoCopies,
): Promise<CopyKeys> {
  for (const size of ["web", "medium", "thumbnail"] as const) {
    await storage.putObject(`${storageKey}${ENDINGS[size]}`, copies[size], WEBP);
  }
  return copyKeysOf(storageKey);
}
