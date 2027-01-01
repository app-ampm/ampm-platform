import {
  arrivalCounts,
  indiaDay,
  journeyWithCity,
  listInWords,
  shortDayOfWeek,
  type ArrivalRoom,
  type Journey,
  type WeddingTravel,
} from "@ampm/core";
import type { Href } from "expo-router";

import type { PageFigure } from "@/components/page-figures";
import { comingOn, tripCarFault, tripCarNames } from "@/features/cars/cars.format";
import { guestsWords } from "@/features/guests/guests.format";
import { countOf, newsOf, timeWords } from "@/features/travel/travel.format";

import type { Arriving, CarParty } from "./arriving";

/* What the page of arrivals says (TW-56, D-390). Pure words, no fetching. */

/** The arrivals of one wedding. */
export const arrivalsHref = (projectId?: string): Href => ({
  pathname: "/guests/arrivals",
  params: projectId ? { wedding: projectId } : {},
});

export const arrivalsOf = ({ journeys }: Pick<WeddingTravel, "journeys">): readonly Journey[] =>
  journeys.filter(({ direction }) => direction === "arrival");

const areWords = (count: number): string => (count === 1 ? "is" : "are");

/**
 * Where the whole wedding stands, over the page.
 *
 * @example
 * arrivalsStanding(travel); // "142 guests are here. 40 are still to come."
 */
export function arrivalsStanding(travel: Pick<WeddingTravel, "journeys">): string {
  const { here, due, late } = arrivalCounts(arrivalsOf(travel));
  const left = due + late;
  if (here + left === 0) return "Nobody has said how they come yet";
  const said = here === 0 ? "Nobody is here yet" : `${guestsWords(here)} ${areWords(here)} here`;
  return left === 0 ? `${said}.` : `${said}. ${left} ${areWords(left)} still to come.`;
}

/** The day's own figures: who is here, who is due and who is late. */
export function dayFigures(arriving: readonly Arriving[]): readonly PageFigure[] {
  const { here, due, late } = arrivalCounts(arriving.map(({ journey }) => journey));
  return [
    { key: "here", value: String(here), note: "Here" },
    { key: "due", value: String(due), note: "Still to come" },
    { key: "late", value: String(late), note: "Late", isLate: late > 0 },
  ];
}

/** "Rao family, 3". */
export const homeWords = ({ journey }: Arriving): string =>
  `${journey.household.name}, ${countOf([journey])}`;

/** Where they sleep: "Rooms 213 and 214"; "Deluxe room, no number yet" until the hotel gives it one. */
export function roomWords(rooms: readonly Pick<ArrivalRoom, "number" | "kind">[]): string | null {
  const numbers = rooms.flatMap(({ number }) => number ?? []);
  const kinds = [...new Set(rooms.filter(({ number }) => number === null).map(({ kind }) => kind))];
  const known =
    numbers.length > 0 && `${numbers.length === 1 ? "Room" : "Rooms"} ${listInWords(numbers)}`;
  const unknown = kinds.length > 0 && `${listInWords(kinds)}, no number yet`;
  return [known, unknown].filter(Boolean).join("; ") || null;
}

/** What they come on, then where they sleep and which car meets them. */
export function lineOf({ journey, home, cars }: Arriving): string {
  const room = home?.rooms && roomWords(home.rooms);
  const to = [room, cars && tripCarNames(cars)].filter(Boolean).join(", ");
  return [journeyWithCity(journey), to].filter(Boolean).join(". ");
}

/** What somebody has to do about their car before they come; null once they are here. */
export const carFault = ({ journey, cars }: Arriving): string | null =>
  journey.arrivedAt === null && cars ? tripCarFault(cars) : null;

/** One household, as a screen reader says it. */
export const arrivingSummary = (arriving: Arriving): string =>
  [
    homeWords(arriving),
    timeWords(arriving.at),
    ...newsOf([arriving.journey]).map(({ label }) => label),
    lineOf(arriving),
    carFault(arriving),
  ]
    .filter(Boolean)
    .join(". ");

const clock = new Intl.DateTimeFormat("en-GB", {
  ...{ hour: "2-digit", minute: "2-digit", hour12: false },
  timeZone: "Asia/Kolkata",
});

/** When they were seen here, on the wedding's clock: "10:52", with its day once that is another one. */
export function hereSince({ arrivedAt, date }: Pick<Journey, "arrivedAt" | "date">): string | null {
  if (arrivedAt === null) return null;
  const at = new Date(arrivedAt);
  const day = indiaDay(at);
  return day === date ? clock.format(at) : `${clock.format(at)} on ${shortDayOfWeek(day)}`;
}

/** How many of a car's people are here: "3 of 7 here". */
export function seenWords(parties: readonly CarParty[]): string {
  const count = (among: readonly CarParty[]): number =>
    among.reduce((sum, party) => sum + comingOn(party).length, 0);
  const here = parties.filter(({ arriving }) => (arriving?.journey.arrivedAt ?? null) !== null);
  return `${count(here)} of ${count(parties)} here`;
}

/** Those of a day before who were never marked: "9 not marked on Thu 11 Feb". */
export const behindWords = (date: string, journeys: readonly Journey[]): string =>
  `${countOf(journeys)} not marked on ${shortDayOfWeek(date)}`;
