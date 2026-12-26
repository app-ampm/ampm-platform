import type { Journey, TravelMode } from "./schemas";

/* A journey in words, on the team's pages, on the drivers' sheet and in the files (TW-56, D-386, D-389). */

export const TRAVEL_MODE_WORDS: Readonly<Record<TravelMode, string>> = {
  flight: "Flight",
  train: "Train",
  road: "By road",
};

/**
 * What they are on: "6E 2131", "Train 12963", "By road".
 *
 * @example
 * journeyName({ mode: "flight", number: null }); // "Flight, no number yet"
 */
export function journeyName({ mode, number }: Pick<Journey, "mode" | "number">): string {
  if (mode === "road") return TRAVEL_MODE_WORDS.road;
  if (number === null) return `${TRAVEL_MODE_WORDS[mode]}, no number yet`;
  return mode === "train" ? `Train ${number}` : number;
}

type Way = Pick<Journey, "direction" | "from" | "to">;

/** Where they come from, or go to: "Mumbai"; null while nobody knows. */
const cityOf = ({ direction, from, to }: Way): string | null =>
  direction === "arrival" ? from : to;

/** "From Mumbai", "To Delhi"; null while nobody knows. */
export function cityWords(way: Way): string | null {
  const city = cityOf(way);
  return city === null ? null : `${way.direction === "arrival" ? "From" : "To"} ${city}`;
}

/** Both in one line: "6E 2131 from Mumbai". */
export function journeyWithCity(journey: Way & Pick<Journey, "mode" | "number">): string {
  const city = cityOf(journey);
  const name = journeyName(journey);
  return city === null
    ? name
    : `${name} ${journey.direction === "arrival" ? "from" : "to"} ${city}`;
}
