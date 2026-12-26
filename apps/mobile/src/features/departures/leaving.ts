import type { Journey, LeavingHome, LeavingPerson, WeddingCars } from "@ampm/core";

import { carsOfTrip, type TripCars } from "@/features/cars/trip-cars";

/* Who goes home on one day, with all that whoever sees them off needs (TW-55, D-424). No fetching. */

/** Those of one household who leave together, as they stand now. */
export interface Leaving {
  readonly key: string;
  readonly home: LeavingHome;
  /** What takes them home; null while nobody has said it, and for a reader who may not see the travel. */
  readonly journey: Journey | null;
  /** Null for a reader who may not see the cars, and until they are read. */
  readonly cars: TripCars | null;
  readonly here: readonly LeavingPerson[];
}

/** What the page has read. */
export interface DeparturesRead {
  readonly homes: readonly LeavingHome[];
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars | undefined;
}

export const isHere = ({ standing }: LeavingPerson): boolean => standing === "here";

const keyOf = ({ journeyId, household }: LeavingHome): string => journeyId ?? household.id;

/** Later than any time there is, for those of whom nobody knows one. */
const LAST = "99:99";
const timeOf = ({ journey }: Leaving): string => journey?.time ?? LAST;
/** When the last of them left; before any time there is where they never came. */
const leftAt = ({ home }: Leaving): string =>
  home.people
    .flatMap(({ at }) => at ?? [])
    .sort()
    .at(-1) ?? "";

/** Those with somebody still here by when they go; then the rest, the last to leave first. */
function inOrder(one: Leaving, other: Leaving): number {
  const isDone = one.here.length === 0;
  if (isDone !== (other.here.length === 0)) return isDone ? 1 : -1;
  return (
    (isDone
      ? leftAt(other).localeCompare(leftAt(one))
      : timeOf(one).localeCompare(timeOf(other))) ||
    one.home.household.name.localeCompare(other.home.household.name, "en")
  );
}

/** The households that go home on one day. */
export function leavingOn(
  date: string,
  { homes, journeys, cars }: DeparturesRead,
): readonly Leaving[] {
  const byId = new Map(journeys.map((journey) => [journey.id, journey]));
  return homes
    .filter((home) => home.date === date)
    .map((home) => {
      const journey = (home.journeyId && byId.get(home.journeyId)) || null;
      return {
        ...{ key: keyOf(home), home, journey },
        cars: cars && journey ? carsOfTrip({ journeys: [journey] }, cars) : null,
        here: home.people.filter(isHere),
      };
    })
    .sort(inOrder);
}

/** The days on which somebody goes home, the first of them first. */
export const leavingDays = (homes: readonly LeavingHome[]): readonly { readonly date: string }[] =>
  [...new Set(homes.map(({ date }) => date))].sort().map((date) => ({ date }));

export interface StillHere {
  readonly date: string;
  readonly count: number;
}

/** Those who were to go on a day before this one and are still here, of the last such day; null for none. */
export function leftBehind(homes: readonly LeavingHome[], today: string): StillHere | null {
  const open = homes.filter(({ date, people }) => date < today && people.some(isHere));
  const date = open
    .map((home) => home.date)
    .sort()
    .at(-1);
  if (date === undefined) return null;
  const then = open.filter((home) => home.date === date);
  return { date, count: then.flatMap(({ people }) => people.filter(isHere)).length };
}

const plain = (text: string): string => text.replace(/\s/g, "").toLowerCase();

/** Whether these words are in the household's name, a guest's, a room's number or where they go. */
export function matches({ home, journey }: Leaving, words: string): boolean {
  const said = [
    home.household.name,
    ...home.people.map(({ name }) => name),
    ...(home.rooms ?? []).map(({ number }) => number),
    ...(journey ? [journey.number, journey.to] : []),
  ];
  return said.some((text) => text !== null && plain(text).includes(plain(words)));
}
