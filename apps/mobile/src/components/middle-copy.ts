import type { MediaGalleryItem } from "@ampm/core";

/**
 * The address of a photo's middle copy, for a tile or a phone's page (D-469). An API from before it has none, and the
 * large copy stands in.
 *
 *   <MediaImage uri={middleCopy(photo)} … />
 */
export const middleCopy = (photo: Pick<MediaGalleryItem, "mediumUrl" | "webUrl">): string =>
  photo.mediumUrl ?? photo.webUrl;
