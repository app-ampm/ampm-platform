import { useState } from "react";

/** Well within the quarter of an hour a link lasts. */
const KEEP_MS = 10 * 60_000;

/**
 * The same photos with the links they had, while those last: each reading of the page answers new ones, and a picture whose
 * address changes is loaded again.
 *
 *   const photos = useSteadyPhotos(incident.photos);
 */
export function useSteadyPhotos<Photo extends { readonly id: string }>(
  photos: readonly Photo[],
): readonly Photo[] {
  const now = Date.now();
  const [held, setHeld] = useState({ photos, at: now });
  const isSame =
    now - held.at < KEEP_MS &&
    held.photos.length === photos.length &&
    held.photos.every(({ id }, index) => id === photos[index]?.id);
  if (isSame) return held.photos;
  setHeld({ photos, at: now });
  return photos;
}
