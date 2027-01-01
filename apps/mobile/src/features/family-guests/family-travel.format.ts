import {
  countWord,
  dayOfWeek,
  listInWords,
  spokenTime,
  TRAVEL_MODE_WORDS,
  type ClientHouseholdTravel,
  type ClientTravelDay,
  type ClientTravelNumbers,
  type ClientTravelStanding,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { peopleWords } from "@/features/guests/guests.format";

import type { HouseholdRow, HouseholdStanding } from "./household-part";

/* The words of how a wedding's guests come and go home, as its own family reads them (CP-31, CP-32, D-391). */

/** Whether there is anything to say of it yet: somebody said how they come, or go home. */
export const hasTravel = ({ told, days }: Pick<ClientTravelNumbers, "told" | "days">): boolean =>
  told > 0 || days.length > 0;

type Standing = Pick<ClientTravelNumbers, "told" | "here">;

const are = (count: number): string => (count === 1 ? "is" : "are");

/**
 * How far they are: who has said how they come and, once the first are here, who of them is.
 *
 * @example
 * travelLine({ told: 184, here: 0 }); // "184 people have said how they come."
 * travelLine({ told: 184, here: 142 }); // "142 people are here. 42 are still to come."
 */
export function travelLine({ told, here }: Standing): string {
  if (told === 0) return "Nobody has said how they come yet.";
  if (here === 0) return `${peopleWords(told)} ${told === 1 ? "has" : "have"} said how they come.`;
  const left = told - here;
  const isHere = `${peopleWords(here)} ${are(here)} here.`;
  return left === 0 ? isHere : `${isHere} ${left} ${are(left)} still to come.`;
}

/** Who comes and has not said how yet; null when everybody has. */
export const untoldLine = ({ untold }: Pick<ClientTravelNumbers, "untold">): string | null =>
  untold === 0
    ? null
    : `${peopleWords(untold)} ${untold === 1 ? "hasn’t" : "haven’t"} said yet. Our RSVP team asks them.`;

/** "Thursday 11", the month being that of the wedding; in full where they come in one month and go home in the next. */
const dayLabel = (date: string, isOneMonth: boolean): string => {
  const day = dayOfWeek(date);
  return isOneMonth ? day.split(" ").slice(0, 2).join(" ") : day;
};

/** Each day with how many come and how many go home: "184 come, 3 go home". */
export function dayRows(days: readonly ClientTravelDay[]): readonly FactRow[] {
  const isOneMonth = new Set(days.map(({ date }) => date.slice(0, 7))).size === 1;
  return days.map(({ date, arriving, leaving }) => ({
    key: date,
    label: dayLabel(date, isOneMonth),
    value: [
      arriving > 0 ? `${arriving} ${arriving === 1 ? "comes" : "come"}` : null,
      leaving > 0 ? `${leaving} ${leaving === 1 ? "goes" : "go"} home` : null,
    ]
      .filter(Boolean)
      .join(", "),
  }));
}

/** Where a household is on its way; nothing for one that told and is not here yet, nor for one of whom nobody comes. */
export const TRAVEL_STANDINGS: Readonly<Record<ClientTravelStanding, HouseholdStanding | null>> = {
  here: { label: "They’re here", tone: "success" },
  waiting: { label: "Not said yet", tone: "danger" },
  told: null,
  nobody: null,
};

type JourneyRead = ClientHouseholdTravel["journeys"][number];

/** "Flight from Mumbai", "By road to Delhi", "By road". */
const byWhat = ({ mode, city, direction }: JourneyRead): string =>
  [TRAVEL_MODE_WORDS[mode], city && `${direction === "arrival" ? "from" : "to"} ${city}`]
    .filter(Boolean)
    .join(" ");

const WAY = { arrival: "They come", departure: "They go home" } as const;

/** "Meera Kapoor and Rohan Kapoor"; "All four" for a household that travels together. */
const whoOf = (names: readonly string[], inHousehold: number): string =>
  names.length > 2 && names.length === inHousehold
    ? `All ${countWord(inHousehold)}`
    : listInWords(names);

/**
 * Each journey of a household: when, by what, and who of its people is on it.
 *
 * @example
 * householdJourneyRows(data, 4)[0]; // { title: "They come Thursday 11 February, 2:20 pm", line: "Flight from Delhi. All four", … }
 */
export const householdJourneyRows = (
  { standing, journeys }: ClientHouseholdTravel,
  inHousehold: number,
): readonly HouseholdRow[] =>
  journeys.map((journey) => ({
    key: journey.id,
    title: [
      `${WAY[journey.direction]} ${dayOfWeek(journey.date)}`,
      journey.time && spokenTime(journey.time),
    ]
      .filter(Boolean)
      .join(", "),
    line: [
      byWhat(journey),
      whoOf(journey.people, inHousehold),
      // Said over the rows once all of them are.
      journey.isHere && standing !== "here" ? "Here" : null,
    ]
      .filter(Boolean)
      .join(". "),
  }));
