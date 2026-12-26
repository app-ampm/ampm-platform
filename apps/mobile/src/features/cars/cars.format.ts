import {
  backAt,
  dayOfWeek,
  hasLeft,
  listInWords,
  needsLook,
  seatsNeeded,
  type Car,
  type Ride,
  type Rider,
  type TravelDirection,
} from "@ampm/core";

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

/** How the cars panel is headed: "The cars on Friday 12 February". */
export const carsTitle = (date: string | undefined): string =>
  date === undefined ? "The cars" : `The cars on ${dayOfWeek(date)}`;
