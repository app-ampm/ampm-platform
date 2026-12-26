import {
  hasLeft,
  journeyWithCity,
  stillTravelling,
  type Journey,
  type Traveller,
  type TravelDirection,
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

/** One line of the day, as a screen reader says it: with its cars, or who asked for one while those are not read. */
export function tripSummary(trip: Trip, car: string | null = null): string {
  const [first] = trip.journeys;
  if (!first) return "";
  const pickup = pickupWords(trip);
  return [
    timeWords(first),
    journeyWithCity(first),
    whoWords(trip),
    car ?? (pickup && `Pickup ${pickup.toLowerCase()}`),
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
