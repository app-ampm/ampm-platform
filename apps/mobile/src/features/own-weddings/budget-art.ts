import type { SceneName } from "@ampm/ui";

/** A drawing for what a part of the budget is for, by the words in its name; AMPM names the categories itself. */
const DRAWINGS: readonly (readonly [RegExp, SceneName])[] = [
  [/venue|room|hotel|stay/, "lake"],
  [/food|drink|cater|menu/, "thali"],
  [/d[eé]cor|flower|floral|mandap|light/, "wedding"],
  [/photo|film|video/, "photo"],
  [/music|artist|dance|entertain|dj/, "sangeet"],
  [/car|van|transport|travel/, "hills"],
  [/makeup|hair|mehendi/, "mehendi"],
  [/invit|stationery|card/, "invite"],
];

/**
 * The drawing beside one category of the budget (Portal-Budget); a garden where the name says nothing.
 *
 * @example
 * categoryDrawing("Food and drink"); // "thali"
 */
export const categoryDrawing = (name: string): SceneName =>
  DRAWINGS.find(([words]) => words.test(name.toLowerCase()))?.[1] ?? "garden";
