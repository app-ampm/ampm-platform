import { useState } from "react";

import type { IncidentPhoto } from "@ampm/core";

/** Well within the quarter of an hour a link lasts. */
const KEEP_MS = 10 * 60_000;

/**
 * The same photos with the links they had, while those last: each reading of the incidents, every half a minute, answers
 * new ones, and a picture whose address changes is loaded again.
 *
 *   const photos = useSteadyPhotos(incident.photos);
 */
export function useSteadyPhotos(photos: readonly IncidentPhoto[]): readonly IncidentPhoto[] {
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
