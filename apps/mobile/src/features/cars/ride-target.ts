import type { Journey, Ride, TravelDirection, Trip, WeddingCars } from "@ampm/core";

import { carsOfTrip } from "./trip-cars";

/* What the form for a car's ride opens on (TW-56, D-389). */

/** The ride to change; or a new one for those who travel on a day, first of all those of one trip. */
export interface RideTarget {
  readonly ride: Ride | null;
  readonly direction: TravelDirection;
  /** The day its people travel, which is not always the day the car goes. */
  readonly day: string;
  /** The journeys of the flight, train or drive that was pressed. */
  readonly trip: readonly Journey[];
}

export interface RideSource {
  readonly target: RideTarget | null;
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars;
}

/** To change a ride: those it is for, on the day they travel. */
export function changeOfRide(ride: Ride, journeys: readonly Journey[]): RideTarget {
  const inIt = new Set(ride.people.map(({ guestId }) => guestId));
  const own = journeys.find(
    ({ direction, people }) =>
      direction === ride.direction && people.some(({ guestId }) => inIt.has(guestId)),
  );
  return { ride, direction: ride.direction, day: own?.date ?? ride.date, trip: [] };
}

/** What lands and what leaves on a day. */
interface DayTrips {
  readonly date: string;
  readonly trips: Readonly<Record<TravelDirection, readonly Trip[]>>;
}

/** A pickup for those of a trip; without one, for whoever still waits that day, those who arrive first. */
export function newRide(trip: Trip | null, day: DayTrips, cars: WeddingCars): RideTarget {
  const [first] = trip?.journeys ?? [];
  if (trip && first) {
    return { ride: null, direction: first.direction, day: first.date, trip: trip.journeys };
  }
  const { arrival, departure } = day.trips;
  const isWaiting = (one: Trip): boolean => carsOfTrip(one, cars).waiting > 0;
  const isLeaving = !arrival.some(isWaiting) && (departure.some(isWaiting) || arrival.length === 0);
  const direction = isLeaving ? "departure" : "arrival";
  return { ride: null, direction, day: day.date, trip: [] };
}
