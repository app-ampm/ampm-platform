import {
  backAt,
  hasLeft,
  listInWords,
  needsLook,
  seatsNeeded,
  type Car,
  type Ride,
  type Rider,
  type TravelDirection,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { peopleWords } from "@/features/guests/guests.format";

import type { CarRide, TripCars } from "./trip-cars";

/* What the travel page says of the cars and their rides (TW-56, D-389). Pure words, no fetching. */

/** What a car does each way, as its form and its sheet say it. */
export const CAR_WAYS: Readonly<
  Record<TravelDirection, { readonly tab: string; readonly does: string; readonly there: string }>
> = {
  arrival: { tab: "Meet them", does: "Meets", there: "There at" },
  departure: { tab: "Take them", does: "Takes", there: "Picks up at" },
};

export const seatsWords = (seats: number): string => (seats === 1 ? "1 seat" : `${seats} seats`);

/** Under a car's name: "Suresh, 12 seats, RJ 27 AB 1234". */
export const carLine = ({ driverName, seats, registration }: Car): string =>
  [driverName, seatsWords(seats), registration].filter(Boolean).join(", ");

/** "13:05 to 15:05": when a car is there for them, and when it is back. */
export const outWords = (ride: Pick<Ride, "date" | "time" | "minutes">): string =>
  `${ride.time} to ${backAt(ride).time}`;

/** Those of a ride who still come. */
export const comingOn = ({ people }: { readonly people: readonly Rider[] }): readonly Rider[] =>
  people.filter((person) => !hasLeft(person));

export const rideTitle = ({ car, ride }: CarRide): string => `${car.name}, ${ride.time}`;

/** "Meets 9 people". */
export const whomWords = (direction: TravelDirection, count: number): string =>
  `${CAR_WAYS[direction].does} ${peopleWords(count)}`;

/** The same of a ride, for those who still come. */
export const rideWhom = (ride: Pick<Ride, "direction" | "people">): string =>
  whomWords(ride.direction, comingOn(ride).length);

export const isAmiss = ({ people }: Pick<Ride, "people">): boolean => people.some(needsLook);

export const LOOK_AGAIN = "Look again";

/** One ride, as a screen reader says it. */
export const rideSummary = ({ car, ride }: CarRide): string =>
  [`${car.name}, ${outWords(ride)}`, rideWhom(ride), isAmiss(ride) && LOOK_AGAIN]
    .filter(Boolean)
    .join(". ");

/** Beside somebody whose journey is not the one their car was planned for; null while all is well. */
export function changeWords({ change }: Pick<Rider, "change">): string | null {
  if (change === "off") return "Their journey is off";
  return change === "moved" ? "Their journey moved" : null;
}

/** "9 of 12 seats". */
export const takenWords = (
  people: Parameters<typeof seatsNeeded>[0],
  { seats }: Pick<Car, "seats">,
): string => `${seatsNeeded(people)} of ${seatsWords(seats)}`;

/** The cars of a trip: "Van 3 and Van 4"; null while it has none. */
export const tripCarNames = ({ rides }: Pick<TripCars, "rides">): string | null =>
  rides.length === 0 ? null : listInWords([...new Set(rides.map(({ car }) => car.name))]);

/** Who drives them: "Suresh, Imran"; null while nobody knows. */
export function tripDrivers({ rides }: Pick<TripCars, "rides">): string | null {
  const names = [...new Set(rides.flatMap(({ car }) => car.driverName ?? []))];
  return names.length === 0 ? null : names.join(", ");
}

export interface TripStanding {
  readonly label: string;
  readonly tone: StatusTone;
}

/** What is still to be done about a trip's cars; null when nothing is. */
export function tripCarFault(cars: TripCars): string | null {
  if (cars.isAmiss) return LOOK_AGAIN;
  if (cars.waiting === 0) return null;
  if (cars.rides.length === 0) return "No car yet";
  return cars.waiting === 1 ? "1 has no car" : `${cars.waiting} have no car`;
}

/** A trip's cars in one line, as a screen reader says it. */
export const tripCarSummary = (cars: TripCars): string | null =>
  [tripCarNames(cars), tripDrivers(cars), tripCarFault(cars)].filter(Boolean).join(", ") || null;

/** Where a trip's cars stand, at the end of its line: "3 have no car", "Ready", "No car wanted". */
export function tripCarStanding(cars: TripCars): TripStanding {
  const fault = tripCarFault(cars);
  if (fault !== null) return { label: fault, tone: "danger" };
  return cars.rides.length === 0
    ? { label: "No car wanted", tone: "neutral" }
    : { label: "Ready", tone: "success" };
}

/** Under a ride's seats: "2 of 6 seats. Meets 3 people, back at 14:45". */
export const rideLine = ({ car, ride }: CarRide): string =>
  `${takenWords(comingOn(ride), car)}. ${rideWhom(ride)}, back at ${backAt(ride).time}`;
