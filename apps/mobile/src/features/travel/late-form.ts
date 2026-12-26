import {
  CLOCK_TIME,
  expectedAt,
  journeyName,
  lateFrom,
  lateWords,
  type Journey,
  type Trip,
} from "@ampm/core";

import { householdsWords, peopleWords } from "@/features/guests/guests.format";

import { countOf } from "./travel.format";

/* The form for a flight that comes at another time than it was to (TW-56, D-390). No fetching. */

export interface LateDraft {
  readonly time: string;
}

export const LATE_LABELS = { time: "Expected at" } as const;

/** Those of a trip who are not here yet: the news is about them. */
export const stillOn = (trip: Pick<Trip, "journeys"> | null): readonly Journey[] =>
  trip?.journeys.filter(({ arrivedAt }) => arrivedAt === null) ?? [];

export const draftFromLate = (journey: Journey | undefined): LateDraft => ({
  time: (journey && expectedAt(journey).time) ?? "",
});

export const checkLate = ({ time }: LateDraft): Record<keyof LateDraft, string | undefined> => ({
  time: CLOCK_TIME.test(time) ? undefined : "Enter a time, such as 19:30",
});

/** What a new time comes to, beside its own: "40 min late", "On time"; null until a time is typed. */
export function comesTo({ time }: Pick<Journey, "time">, draft: LateDraft): string | null {
  if (time === null || !CLOCK_TIME.test(draft.time)) return null;
  const late = lateFrom(time, draft.time);
  return late === null ? "On time" : lateWords(late);
}

/** "6E 2131", or whose drive it is. */
export const lateName = (journey: Journey): string =>
  journey.mode === "road" || journey.number === null
    ? journey.household.name
    : journeyName(journey);

/**
 * What the form is about, over its one field.
 *
 * @example
 * lateAbout([rao, mehta]); // "It was to come at 10:40. A new time is for everybody on it who is not here yet: 9 people, …"
 */
export function lateAbout(journeys: readonly Journey[]): string {
  const [first] = journeys;
  if (!first) return "";
  const was = `It was to ${first.direction === "arrival" ? "come" : "leave"} at ${first.time}.`;
  if (journeys.length === 1) return was;
  const whom = `${peopleWords(countOf(journeys))}, ${householdsWords(journeys.length)}`;
  return `${was} A new time is for everybody on it who is not here yet: ${whom}.`;
}
