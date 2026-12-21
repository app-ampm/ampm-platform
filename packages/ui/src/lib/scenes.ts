/**
 * The illustrated places: which drawing stands for a destination until AMPM has cleared photographs of
 * its own. Plain data, so the apps (bundled files, `Artwork`) and the website (`/art/lake.svg`) agree.
 */
export const PLACE_SCENES = [
  "lake",
  "garden",
  "aravalli",
  "fort",
  "haveli",
  "beach",
  "hills",
  "backwater",
  "dunes",
  "ganga",
  "coffee",
] as const;

/** The wedding's own pictures: its functions, and what AMPM arranges for it. */
export const WEDDING_SCENES = [
  "mehendi",
  "haldi",
  "sangeet",
  "wedding",
  "thali",
  "invite",
  "photo",
] as const;

export type PlaceScene = (typeof PLACE_SCENES)[number];
export type WeddingScene = (typeof WEDDING_SCENES)[number];
export type SceneName = PlaceScene | WeddingScene;

/** The drawings that are not a scene: the palace fronts, the peacock, the garlands over a door. */
export type OrnamentName =
  | "home-front"
  | "wide-front"
  | "lake-nomoon"
  | "sky-wide"
  | "peacock"
  | "feather"
  | "toran"
  | "toran-wide"
  | "marigold"
  | "marigold-dim"
  | "marigold-dim-light";

export type ArtName = SceneName | OrnamentName;

/**
 * By the name AMPM gives the destination, or a word in it ("Kerala backwaters", "North Goa"). A place
 * with several drawings gives each of its hotels one of them, so a list doesn't repeat one picture.
 */
const SCENES_BY_PLACE: readonly (readonly [string, readonly PlaceScene[]])[] = [
  ["udaipur", ["lake", "garden", "aravalli"]],
  ["jaipur", ["haveli", "fort"]],
  ["jodhpur", ["fort"]],
  ["jaisalmer", ["dunes"]],
  ["goa", ["beach"]],
  ["mussoorie", ["hills"]],
  ["kerala", ["backwater"]],
  ["kumarakom", ["backwater"]],
  ["alleppey", ["backwater"]],
  ["rishikesh", ["ganga"]],
  ["coorg", ["coffee"]],
];

/** A place without a drawing of its own. */
const ANY_PLACE: readonly PlaceScene[] = ["haveli"];

/** The same number for the same words, every time and on every device. */
function steadyNumber(words: string): number {
  let total = 0;
  for (const letter of words) total = (total * 31 + (letter.codePointAt(0) ?? 0)) % 100_003;
  return total;
}

/**
 * The drawing for a destination. With `key` (a hotel's id) the hotels of one place share out its
 * drawings; without it a place always shows its first.
 *
 *   sceneFor("Udaipur")            // "lake"
 *   sceneFor("Udaipur", hotel.id)  // "lake", "garden" or "aravalli", always the same for this hotel
 *   sceneFor("Somewhere new")      // "haveli"
 */
export function sceneFor(destination: string | null | undefined, key?: string): PlaceScene {
  const name = destination?.toLowerCase() ?? "";
  const scenes = SCENES_BY_PLACE.find(([place]) => name.includes(place))?.[1] ?? ANY_PLACE;
  const index = key === undefined ? 0 : steadyNumber(key) % scenes.length;
  return scenes[index] ?? "haveli";
}
