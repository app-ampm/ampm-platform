import { hasLeft, type Journey, type Traveller } from "./schemas";

/** One flight, train or drive, with the journeys of every household on it. */
export interface Trip {
  readonly key: string;
  readonly journeys: readonly Journey[];
}

/** Those of a journey who may still come. */
export const stillTravelling = ({ people }: Pick<Journey, "people">): readonly Traveller[] =>
  people.filter((person) => !hasLeft(person));

const plain = (text: string | null): string => (text ?? "").replace(/\s/g, "").toLowerCase();

/** A flight or train is one by its number and its time; without a number, and by road, each household's is its own. */
const keyOf = ({ id, mode, number, date, time, direction }: Journey): string =>
  mode === "road" || number === null
    ? id
    : [direction, mode, plain(number), date, time ?? ""].join("|");

const byTime = (one: Journey, other: Journey): number => {
  if (one.date !== other.date) return one.date < other.date ? -1 : 1;
  if (one.time === other.time) return one.household.name.localeCompare(other.household.name, "en");
  if (one.time === null || other.time === null) return one.time === null ? 1 : -1;
  return one.time < other.time ? -1 : 1;
};

/**
 * The journeys of a wedding as the flights, trains and drives they are, the soonest first; those whose time nobody has
 * said stand last on their day.
 *
 * @example
 * tripsOf(journeys); // [{ key: "arrival|flight|6e2131|2027-02-12|13:05", journeys: [rao, kapoor] }, …]
 */
export function tripsOf(journeys: readonly Journey[]): readonly Trip[] {
  const trips = new Map<string, Journey[]>();
  for (const journey of [...journeys].sort(byTime)) {
    const key = keyOf(journey);
    trips.set(key, [...(trips.get(key) ?? []), journey]);
  }
  return [...trips].map(([key, own]) => ({ key, journeys: own }));
}
