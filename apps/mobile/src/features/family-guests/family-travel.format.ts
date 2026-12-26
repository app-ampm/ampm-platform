import {
  dayOfWeek,
  shortDayOfWeek,
  TRAVEL_MODE_WORDS,
  type ClientHouseholdTravel,
  type ClientTravelDay,
  type ClientTravelNumbers,
  type ClientTravelStanding,
} from "@ampm/core";
import type { SharePart } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";
import { peopleWords } from "@/features/guests/guests.format";
import { WAYS } from "@/features/travel/travel.format";

import type { HouseholdStanding } from "./household-part";

/* The words of how a wedding's guests come and go home, as its own family reads them (CP-31, CP-32, D-391). */

/** Whether there is anything to say of it yet: somebody said how they come, or go home. */
export const hasTravel = ({ told, days }: Pick<ClientTravelNumbers, "told" | "days">): boolean =>
  told > 0 || days.length > 0;

type Standing = Pick<ClientTravelNumbers, "told" | "here">;

/** Those who told, by whether they are here. One bar of a single part says nothing. */
export function hereParts({ told, here }: Standing): readonly SharePart[] {
  const left = told - here;
  if (here === 0 || left === 0) return [];
  return [
    {
      key: "here",
      value: here,
      tone: "highlight",
      label: `${here} here`,
      spoken: `${peopleWords(here)} here`,
    },
    {
      key: "left",
      value: left,
      tone: "empty",
      label: `${left} to come`,
      spoken: `${peopleWords(left)} still to come`,
    },
  ];
}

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

/** Each day with how many come and how many go home: "184 come, 3 go home". */
export const dayRows = (days: readonly ClientTravelDay[]): readonly FactRow[] =>
  days.map(({ date, arriving, leaving }) => ({
    key: date,
    label: shortDayOfWeek(date),
    value: [
      arriving > 0 ? `${arriving} ${arriving === 1 ? "comes" : "come"}` : null,
      leaving > 0 ? `${leaving} ${leaving === 1 ? "goes" : "go"} home` : null,
    ]
      .filter(Boolean)
      .join(", "),
  }));

/** Where a household is on its way; nothing for one that told and is not here yet, nor for one of whom nobody comes. */
export const TRAVEL_STANDINGS: Readonly<Record<ClientTravelStanding, HouseholdStanding | null>> = {
  here: { label: "They’re here", tone: "success", icon: "check" },
  waiting: { label: "Not said yet", tone: "warning", icon: "clock" },
  told: null,
  nobody: null,
};

type JourneyRead = ClientHouseholdTravel["journeys"][number];

/** "Coming, flight from Mumbai", "Going home, by road". */
const byWhat = ({ mode, city, direction }: JourneyRead): string =>
  [
    TRAVEL_MODE_WORDS[mode].toLowerCase(),
    city && `${direction === "arrival" ? "from" : "to"} ${city}`,
  ]
    .filter(Boolean)
    .join(" ");

/** Each journey of a household: when, by what, and who of them is on it. */
export const householdJourneyRows = ({
  standing,
  journeys,
}: ClientHouseholdTravel): readonly FactRow[] =>
  journeys.map((journey) => ({
    key: journey.id,
    label: `${WAYS[journey.direction].tab}, ${byWhat(journey)}`,
    value: [dayOfWeek(journey.date), journey.time].filter(Boolean).join(", "),
    detail: [
      journey.people.join(", "),
      // Said over the rows once all of them are.
      journey.isHere && standing !== "here" ? "Here" : null,
    ]
      .filter(Boolean)
      .join(". "),
  }));
