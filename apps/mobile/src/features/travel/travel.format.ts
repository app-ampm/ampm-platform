import {
  hasLeft,
  stillTravelling,
  type Journey,
  type Traveller,
  type TravelDirection,
  type TravelMode,
  type Trip,
  type WeddingTravel,
} from "@ampm/core";
import type { Href } from "expo-router";

import { guestsWords, householdsWords, peopleWords } from "@/features/guests/guests.format";

/* What the travel page says of its flights and its people (TW-56, D-386). Pure words, no fetching. */

/** The travel of one wedding. */
export const travelHref = (projectId?: string): Href => ({
  pathname: "/guests/travel",
  params: projectId ? { wedding: projectId } : {},
});

/** Each way, as the page and its form say it. */
export const WAYS: Readonly<
  Record<TravelDirection, { readonly tab: string; readonly day: string; readonly how: string }>
> = {
  arrival: { tab: "Coming", day: "Arriving", how: "How they come" },
  departure: { tab: "Going home", day: "Going home", how: "How they go home" },
};

export const MODE_WORDS: Readonly<Record<TravelMode, string>> = {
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
  if (mode === "road") return MODE_WORDS.road;
  if (number === null) return `${MODE_WORDS[mode]}, no number yet`;
  return mode === "train" ? `Train ${number}` : number;
}

/** Where they come from, or go to: "From Mumbai", "To Delhi"; null while nobody knows. */
export function cityWords({
  direction,
  from,
  to,
}: Pick<Journey, "direction" | "from" | "to">): string | null {
  const city = direction === "arrival" ? from : to;
  return city === null ? null : `${direction === "arrival" ? "From" : "To"} ${city}`;
}

/** Both in one line: "6E 2131 from Mumbai". */
export function journeyWithCity(journey: Journey): string {
  const { direction, from, to } = journey;
  const city = direction === "arrival" ? from : to;
  const name = journeyName(journey);
  return city === null ? name : `${name} ${direction === "arrival" ? "from" : "to"} ${city}`;
}

export const timeWords = ({ time }: Pick<Journey, "time">): string => time ?? "No time yet";

const peopleOf = (journeys: readonly Journey[]): readonly Traveller[] =>
  journeys.flatMap(stillTravelling);

/** How many of them travel, of those who still come. */
export const countOf = (journeys: readonly Journey[]): number => peopleOf(journeys).length;

/** Who is on it: "Rao family, 4", or "9 people, 4 families" when several are. */
export function whoWords({ journeys }: Pick<Trip, "journeys">): string {
  const [first] = journeys;
  if (!first) return "";
  const count = countOf(journeys);
  return journeys.length === 1
    ? `${first.household.name}, ${count}`
    : `${peopleWords(count)}, ${householdsWords(journeys.length)}`;
}

/** Who asked for a car: "For 4"; null when nobody did. */
export function pickupWords({ journeys }: Pick<Trip, "journeys">): string | null {
  const count = countOf(journeys.filter(({ needsPickup }) => needsPickup));
  return count === 0 ? null : `For ${count}`;
}

/** What the team has to look at: somebody on it does not come any more. */
export function leftWords({ journeys }: Pick<Trip, "journeys">): string | null {
  const left = journeys.flatMap(({ people }) => people.filter(hasLeft));
  if (left.length === 0) return null;
  return left.length === 1 ? `${left[0]?.name} is not coming` : `${left.length} are not coming`;
}

/** One line of the day, as a screen reader says it. */
export function tripSummary(trip: Trip): string {
  const [first] = trip.journeys;
  if (!first) return "";
  const pickup = pickupWords(trip);
  return [
    timeWords(first),
    journeyWithCity(first),
    whoWords(trip),
    pickup && `Pickup ${pickup.toLowerCase()}`,
    leftWords(trip),
  ]
    .filter(Boolean)
    .join(". ");
}

/**
 * Where the wedding's travel stands, over the page.
 *
 * @example
 * travelStanding(travel); // "42 guests have said how they come. 26 have not."
 */
export function travelStanding({ journeys, missing }: WeddingTravel): string {
  const known = countOf(journeys.filter(({ direction }) => direction === "arrival"));
  const said = `${guestsWords(known)} ${known === 1 ? "has" : "have"} said how they come`;
  const left = missing?.arrival ?? 0;
  if (left === 0) return known === 0 ? "Nobody has said how they come yet" : `${said}.`;
  return `${said}. ${left} ${left === 1 ? "has" : "have"} not.`;
}
