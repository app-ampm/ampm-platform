import {
  dayOfWeek,
  journeyWithCity,
  listInWords,
  stillTravelling,
  type Journey,
  type TravelDirection,
  type Trip,
  type WeddingCars,
} from "@ampm/core";

import { peopleWords } from "@/features/guests/guests.format";
import { expectedWords } from "@/features/travel/travel.format";

import { seatsWords } from "./cars.format";
import { draftFromRide } from "./ride-form";
import { carRides, waitingHomes, type WaitingHome } from "./trip-cars";

/* What the ivory card of the travel page says of those who have no car yet (ATravel). Pure words, no fetching. */

/** One trip on which somebody still waits for a car, and what can be done about it. */
export interface NoCar {
  readonly trip: Trip;
  readonly title: string;
  readonly text: string;
  /** What the button says: "Send this car". */
  readonly action: string;
}

const have = (count: number): string => (count === 1 ? "has" : "have");

/** "Rao family has no car", "1 of Rao family has no car", "Rao family and Iyer have no car", "7 people have no car". */
function titleOf(homes: readonly WaitingHome[]): string {
  const count = homes.reduce((sum, { people }) => sum + people.length, 0);
  const [only, ...others] = homes;
  if (only && others.length === 0) {
    const { household } = only.journey;
    return count === stillTravelling(only.journey).length
      ? `${household.name} has no car`
      : `${count} of ${household.name} ${have(count)} no car`;
  }
  const names = homes.map(({ journey }) => journey.household.name);
  return `${names.length > 2 ? peopleWords(count) : listInWords(names)} have no car`;
}

const verbOf = ({ direction, mode }: Pick<Journey, "direction" | "mode">): string => {
  if (direction === "departure") return "leave";
  return mode === "flight" ? "land" : "arrive";
};

/** "They land at 14:20, on 6E 2131 from Delhi." */
function whenWords(journey: Journey): string {
  const time = expectedWords(journey);
  const on = journey.mode === "road" ? "by road" : `on ${journeyWithCity(journey)}`;
  return time === null
    ? `They ${verbOf(journey)} on ${dayOfWeek(journey.date)}, ${on}. Nobody has said at what time.`
    : `They ${verbOf(journey)} at ${time}, ${on}.`;
}

/** The car the form opens with, named with its seats; or that none is free. */
function carWords(trip: Trip, first: Journey, { journeys, cars }: NoCarSource) {
  if (cars.cars.length === 0) {
    return { words: "The wedding has no cars yet.", action: "Add a car" };
  }
  const { direction, date } = first;
  const target = { ride: null, direction, day: date, trip: trip.journeys };
  const { carId, time } = draftFromRide({ target, journeys, cars });
  const car = cars.cars.find(({ id }) => id === carId);
  if (!car) {
    const words = time === "" ? null : "No car with enough seats is free then.";
    return { words, action: "Give them a car" };
  }
  const goesOut = carRides(cars).some(({ ride }) => ride.carId === car.id && ride.date === date);
  return {
    words: `${car.name} is free ${goesOut ? "then" : "all day"}, with ${seatsWords(car.seats)}.`,
    action: "Send this car",
  };
}

export interface NoCarSource {
  /** What lands and what leaves on the day that is shown. */
  readonly trips: Readonly<Record<TravelDirection, readonly Trip[]>>;
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars;
}

/** The first trip of a day on which somebody waits for a car; null once everybody who asked has one. */
export function firstWithoutCar(source: NoCarSource): NoCar | null {
  const { trips, cars } = source;
  for (const trip of [...trips.arrival, ...trips.departure]) {
    const homes = waitingHomes(trip, cars);
    const [first] = homes;
    if (first) {
      const { words, action } = carWords(trip, first.journey, source);
      const text = [whenWords(first.journey), words].filter(Boolean).join(" ");
      return { trip, title: titleOf(homes), text, action };
    }
  }
  return null;
}
