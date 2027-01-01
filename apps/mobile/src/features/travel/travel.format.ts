import {
  addDays,
  arrivalCounts,
  expectedAt,
  hasLeft,
  journeyWithCity,
  lateWords,
  shortDayOfWeek,
  stillTravelling,
  type Journey,
  type Traveller,
  type TravelDirection,
  type Trip,
  type WeddingTravel,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { guestsWords } from "@/features/guests/guests.format";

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

/** Who is on it: "Rao family, 4", "Rao family and Iyer, 6", or "Rao family and 3 more homes, 11". */
export function whoWords({ journeys }: Pick<Trip, "journeys">): string {
  const [first, second, ...more] = journeys.map(({ household }) => household.name);
  if (first === undefined) return "";
  const others = more.length > 0 ? `${more.length + 1} more homes` : second;
  return `${others === undefined ? first : `${first} and ${others}`}, ${countOf(journeys)}`;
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

/** A word beside a flight or a household: how late it is, or that they are here. */
export interface JourneyWord {
  readonly key: "late" | "here";
  readonly label: string;
  readonly tone: StatusTone;
}

/** How late those on it are who are not here yet; null while it is on time as far as anybody knows. */
const lateOf = (journeys: readonly Journey[]): number | null =>
  journeys.find(({ arrivedAt, lateBy }) => arrivedAt === null && lateBy !== null)?.lateBy ?? null;

/**
 * What is new of a flight, a train or a drive on its day (D-390): "40 min late", and who of it is here, "Here" or
 * "3 of 7 here". Nothing while all is as it was planned.
 */
export function newsOf(journeys: readonly Journey[]): readonly JourneyWord[] {
  const late = lateOf(journeys);
  const { here } = arrivalCounts(journeys);
  const count = countOf(journeys);
  return [
    ...(late === null
      ? []
      : [{ key: "late", label: lateWords(late), tone: late > 0 ? "danger" : "info" } as const]),
    ...(here === 0
      ? []
      : [
          {
            key: "here",
            label: isAllHere(journeys) ? "Here" : `${here} of ${count} here`,
            tone: "success",
          } as const,
        ]),
  ];
}

/** Whether everybody on it who still comes is here: nobody looks after their car any more. */
export function isAllHere(journeys: readonly Journey[]): boolean {
  const { here } = arrivalCounts(journeys);
  return here > 0 && here === countOf(journeys);
}

/** When it is expected now: "11:20", "00:10 on Sat 13 Feb" once it is another day's; null while nobody knows a time. */
export function expectedWords(journey: Pick<Journey, "date" | "time" | "lateBy">): string | null {
  const { date, time } = expectedAt(journey);
  if (time === null) return null;
  return date === journey.date ? time : `${time} on ${shortDayOfWeek(date)}`;
}

/**
 * Whether it can be told that this is late: on its day, the evening before and the morning after. A flight that is put off
 * long before is one at another time.
 */
export const isLateNews = (
  { date, time, arrivedAt }: Pick<Journey, "date" | "time" | "arrivedAt">,
  today: string,
): boolean =>
  time !== null && arrivedAt === null && date >= addDays(today, -1) && date <= addDays(today, 1);

/** One line of the day, as a screen reader says it: with its cars, or who asked for one while those are not read. */
export function tripSummary(trip: Trip, car: string | null = null): string {
  const [first] = trip.journeys;
  if (!first) return "";
  const pickup = pickupWords(trip);
  return [
    timeWords(first),
    journeyWithCity(first),
    whoWords(trip),
    ...newsOf(trip.journeys).map(({ label }) => label),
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
