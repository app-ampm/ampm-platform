import {
  expectedAt,
  indiaMoment,
  type ArrivalsDay,
  type ArrivingHome,
  type Journey,
  type Rider,
  type WeddingCars,
} from "@ampm/core";

import { carRides, carsOfTrip, type CarRide, type TripCars } from "@/features/cars/trip-cars";
import { countOf } from "@/features/travel/travel.format";

/* Who comes on one day, with all that whoever meets them needs (TW-56, board Team-Arrivals, D-390). No fetching. */

/** One household that comes, as it stands now. */
export interface Arriving {
  readonly journey: Journey;
  /** When it is expected now. */
  readonly at: Pick<Journey, "date" | "time">;
  /** Null for a reader who may not see the cars, and until they are read. */
  readonly cars: TripCars | null;
  /** Null until it is read; each part of it null for a reader who may not see it. */
  readonly home: ArrivingHome | null;
}

/** What the page has read. */
export interface ArrivalsRead {
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars | undefined;
  readonly homes: ArrivalsDay | undefined;
}

/** Later than any time there is, for those who have not said theirs. */
const LAST = "99:99";
const whenOf = ({ at }: Arriving): string => `${at.date} ${at.time ?? LAST}`;

/** Those still to come by when they are expected; then those who are here, the last to come first. */
function inOrder(one: Arriving, other: Arriving): number {
  const [here, otherHere] = [one.journey.arrivedAt, other.journey.arrivedAt];
  if (here !== null && otherHere !== null) return otherHere.localeCompare(here);
  if (here !== null || otherHere !== null) return here === null ? -1 : 1;
  return (
    whenOf(one).localeCompare(whenOf(other)) ||
    one.journey.household.name.localeCompare(other.journey.household.name, "en")
  );
}

/** The households that come on one day and have somebody who still comes. */
export function arrivingOn(
  date: string,
  { journeys, cars, homes }: ArrivalsRead,
): readonly Arriving[] {
  const byJourney = new Map(homes?.homes.map((home) => [home.journeyId, home]));
  return journeys
    .filter((journey) => journey.direction === "arrival" && journey.date === date)
    .filter((journey) => countOf([journey]) > 0)
    .map((journey) => ({
      journey,
      at: expectedAt(journey),
      cars: cars ? carsOfTrip({ journeys: [journey] }, cars) : null,
      home: byJourney.get(journey.id) ?? null,
    }))
    .sort(inOrder);
}

/** How long before somebody is expected they may come out: a flight lands early, a drive goes well. */
const AHEAD_MS = 30 * 60_000;

/** Whether they are to be met about now, so that one press says they are here. */
export function isExpectedNow({ journey, at }: Arriving, today: string, now: Date): boolean {
  if (journey.arrivedAt !== null || journey.date > today) return false;
  if (at.time === null) return true;
  return now.getTime() >= indiaMoment(at.date, at.time).getTime() - AHEAD_MS;
}

const plain = (text: string): string => text.replace(/\s/g, "").toLowerCase();

/** Whether these words are in the household's name, a guest's, the flight's number or where they come from. */
export function matches({ journey }: Arriving, words: string): boolean {
  const { household, people, number, from } = journey;
  const said = [household.name, ...people.map(({ name }) => name), number, from];
  return said.some((text) => text !== null && plain(text).includes(plain(words)));
}

/** Those of one household in a car, with how they come that day. */
export interface CarParty {
  readonly key: string;
  readonly name: string;
  readonly people: readonly Rider[];
  /** Null for somebody who comes another way, or on another day, than the car was planned for. */
  readonly arriving: Arriving | null;
}

export interface CarArrival {
  readonly own: CarRide;
  readonly parties: readonly CarParty[];
}

function partiesOf(people: readonly Rider[], byGuest: ReadonlyMap<string, Arriving>) {
  const parties = new Map<string, CarParty>();
  for (const person of people) {
    const arriving = byGuest.get(person.guestId) ?? null;
    const key = arriving?.journey.id ?? person.household.id;
    const party = parties.get(key) ?? { key, name: person.household.name, people: [], arriving };
    parties.set(key, { ...party, people: [...party.people, person] });
  }
  return [...parties.values()];
}

/** The cars that meet people on one day, with whom each of them waits for: what a driver has to know (AC-11.3). */
export function carArrivals(
  date: string,
  cars: WeddingCars,
  arriving: readonly Arriving[],
): readonly CarArrival[] {
  const byGuest = new Map(
    arriving.flatMap((each) => each.journey.people.map(({ guestId }) => [guestId, each] as const)),
  );
  return carRides(cars)
    .filter(
      ({ ride }) =>
        ride.direction === "arrival" &&
        (ride.date === date || ride.people.some(({ guestId }) => byGuest.has(guestId))),
    )
    .map((own) => ({ own, parties: partiesOf(own.ride.people, byGuest) }));
}
