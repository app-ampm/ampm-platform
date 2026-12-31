/**
 * The photographs that come with the apps and the website: places, functions and the pages that open on one. Plain data,
 * so the apps (bundled files) and the website (`next/image` files) agree. The files are in assets/photos/, whose README
 * says how to replace one. A hotel, a vendor or a design never shows one of these: without a photograph of its own it is
 * a `PhotoPanel` with its name.
 */
export const PHOTO_NAMES = [
  "hero",
  "lake",
  "lake2",
  "tree",
  "tree2",
  "mandap",
  "mandap2",
  "arches",
  "arches2",
  "pavilion",
  "pavilion2",
  "lounge",
  "corridor",
  "book",
] as const;

export type PhotoName = (typeof PHOTO_NAMES)[number];

/** Which part of a photograph stays when its frame crops it: percentages from the left and the top. */
export interface PhotoFrame {
  readonly left: number;
  readonly top: number;
}

/** What each photograph is about, so that a narrow frame doesn't show a wall or plain sky. */
export const PHOTO_FRAMES: Readonly<Record<PhotoName, PhotoFrame>> = {
  hero: { left: 72, top: 50 },
  lake: { left: 60, top: 50 },
  lake2: { left: 62, top: 50 },
  tree: { left: 50, top: 50 },
  tree2: { left: 50, top: 50 },
  mandap: { left: 40, top: 50 },
  mandap2: { left: 60, top: 50 },
  arches: { left: 50, top: 60 },
  arches2: { left: 50, top: 50 },
  pavilion: { left: 40, top: 50 },
  pavilion2: { left: 30, top: 50 },
  lounge: { left: 26, top: 50 },
  corridor: { left: 50, top: 50 },
  book: { left: 60, top: 50 },
};

/** By the name AMPM gives the destination, or a word in it ("Kerala backwaters", "North Goa"). */
const PHOTO_BY_PLACE: readonly (readonly [string, PhotoName])[] = [
  ["udaipur", "lake"],
  ["jaipur", "arches2"],
  ["jodhpur", "pavilion"],
  ["goa", "tree2"],
  ["kerala", "tree"],
  ["mussoorie", "mandap"],
];

/** A place without a photograph of its own. */
const ANY_PLACE: PhotoName = "lake2";

/**
 * The photograph for a destination. It stands for the place, never for one of its hotels.
 *
 *   placePhoto("Udaipur")          // "lake"
 *   placePhoto("Somewhere new")    // "lake2"
 */
export function placePhoto(destination: string | null | undefined): PhotoName {
  const name = destination?.toLowerCase() ?? "";
  return PHOTO_BY_PLACE.find(([place]) => name.includes(place))?.[1] ?? ANY_PLACE;
}
