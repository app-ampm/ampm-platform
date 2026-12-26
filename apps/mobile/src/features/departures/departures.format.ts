import {
  departureCounts,
  formatDay,
  indiaClock,
  indiaDay,
  journeyWithCity,
  shortDayOfWeek,
  type DepartureOutcome,
  type LeavingPerson,
  type LeavingRoom,
  type WeddingDepartures,
} from "@ampm/core";
import type { SharePart, StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { roomWords } from "@/features/arrivals/arrivals.format";
import { tripCarFault, tripCarNames } from "@/features/cars/cars.format";
import { guestsWords, peopleWords } from "@/features/guests/guests.format";

import type { Leaving, StillHere } from "./leaving";

/* What the page of departures says (TW-55, D-424). Pure words, no fetching. */

/** The departures of one wedding. */
export const departuresHref = (projectId?: string): Href => ({
  pathname: "/guests/departures",
  params: projectId ? { wedding: projectId } : {},
});

/**
 * Where the whole wedding stands, over the page.
 *
 * @example
 * departuresStanding(departures); // "142 guests have left. 40 are still here."
 */
export function departuresStanding({ homes }: Pick<WeddingDepartures, "homes">): string {
  const { here, left, never_came } = departureCounts(homes);
  if (here + left + never_came === 0) return "Nobody is known to go home yet";
  if (here === 0) return "Everybody has gone home.";
  const gone =
    left === 0 ? "Nobody has left yet" : `${guestsWords(left)} ${left === 1 ? "has" : "have"} left`;
  return `${gone}. ${here} ${here === 1 ? "is" : "are"} still here.`;
}

/** The day's own bar: who has left, who is still here, and who never came once there is somebody. */
export function dayParts(leaving: readonly Leaving[]): readonly SharePart[] {
  const { here, left, never_came } = departureCounts(leaving.map(({ home }) => home));
  return [
    { key: "left", value: left, tone: "highlight", label: `${left} left` },
    { key: "here", value: here, tone: "empty", label: `${here} still here` },
    ...(never_came === 0
      ? []
      : [
          {
            key: "never_came",
            value: never_came,
            tone: "brand",
            label: `${never_came} never came`,
          } as const,
        ]),
  ];
}

/** "Rao family, 3". */
export const homeWords = ({ home }: Leaving): string =>
  `${home.household.name}, ${home.people.length}`;

/** On the wedding's clock: "10:52", with its day once that is another one. */
export function leftWords(iso: string, date: string): string {
  const day = indiaDay(new Date(iso));
  return day === date ? indiaClock(iso) : `${indiaClock(iso)} on ${shortDayOfWeek(day)}`;
}

export const NO_WAY_HOME = "Nobody wrote down how they go home";

/** What takes them home, then where they slept and which car takes them. */
export function lineOf({ home, journey, cars }: Leaving): string {
  const way = home.journeyId === null ? NO_WAY_HOME : journey && journeyWithCity(journey);
  const from = [home.rooms && roomWords(home.rooms), cars && tripCarNames(cars)]
    .filter(Boolean)
    .join(", ");
  return [way, from].filter(Boolean).join(". ");
}

export interface LeavingWord {
  readonly label: string;
  readonly tone: StatusTone;
}

/** How far they are: "Left 10:52", "2 of 4 left", "Never came"; null while all of them are here. */
export function standingWord({ home: { people, date }, here }: Leaving): LeavingWord | null {
  const left = people.filter(({ standing }) => standing === "left");
  if (here.length > 0) {
    if (here.length === people.length) return null;
    return { label: `${people.length - here.length} of ${people.length} gone`, tone: "info" };
  }
  const last = left
    .flatMap(({ at }) => at ?? [])
    .sort()
    .at(-1);
  if (last === undefined) return { label: "Never came", tone: "neutral" };
  return { label: `Left ${leftWords(last, date)}`, tone: "success" };
}

/** What somebody has to do about their car before they go; null once they have gone. */
export const carFault = ({ cars, here }: Leaving): string | null =>
  cars && here.length > 0 ? tripCarFault(cars) : null;

/** One household, as a screen reader says it. */
export const leavingSummary = (leaving: Leaving): string =>
  [
    homeWords(leaving),
    leaving.journey?.time,
    standingWord(leaving)?.label,
    lineOf(leaving),
    carFault(leaving),
  ]
    .filter(Boolean)
    .join(". ");

/** Where one guest is: "Here", "Left 10:52, Hanna", "Never came, Hanna"; by their room where nobody said it. */
export function personWords({ standing, at, by }: LeavingPerson, date: string): string {
  if (standing === "here") return "Still here";
  if (standing === "never_came") return ["Never came", by].filter(Boolean).join(", ");
  const left = at === null ? "Left" : `Left ${leftWords(at, date)}`;
  return `${left}, ${by ?? "as their room was checked out"}`;
}

/** Under a room they slept in. */
export const keyWords = ({ keyBackAt }: LeavingRoom, date: string): string =>
  keyBackAt === null ? "Not checked out yet" : `Checked out ${leftWords(keyBackAt, date)}`;

/** Those of a day before who are still here: "6 still here from Thu 11 Feb". */
export const behindWords = ({ date, count }: StillHere): string =>
  `${count} still here from ${shortDayOfWeek(date)}`;

/** What is said once it is done. */
export function saidWords(
  name: string,
  outcome: DepartureOutcome | null,
  { count, of }: { readonly count: number; readonly of: number },
): string {
  const who = count === of ? name : `${name}, ${peopleWords(count)}`;
  if (outcome === null) return `${who}: still here`;
  return `${who}: ${outcome === "left" ? "left" : "never came"}`;
}

/** Why nobody can be marked before the wedding's first day. */
export const notBefore = (from: string): string =>
  `Who has left is marked here from ${formatDay(from)} on.`;
