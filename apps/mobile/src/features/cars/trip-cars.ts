import {
  needsLook,
  stillTravelling,
  type Car,
  type Ride,
  type TravelDirection,
  type Trip,
  type WeddingCars,
} from "@ampm/core";

/** A ride with the car that goes. */
export interface CarRide {
  readonly car: Car;
  readonly ride: Ride;
}

/** Every ride with its car, in the order they are given: the soonest first. */
export function carRides({ cars, rides }: WeddingCars): readonly CarRide[] {
  const byId = new Map(cars.map((car) => [car.id, car]));
  return rides.flatMap((ride) => {
    const car = byId.get(ride.carId);
    return car ? [{ car, ride }] : [];
  });
}

/** Which ride each guest has one way: a guest is met once, and taken home once. */
export const ridesByGuest = (
  cars: WeddingCars,
  direction: TravelDirection,
): ReadonlyMap<string, CarRide> =>
  new Map(
    carRides(cars)
      .filter(({ ride }) => ride.direction === direction)
      .flatMap((own) => own.ride.people.map(({ guestId }) => [guestId, own] as const)),
  );

export interface TripCars {
  /** The rides that somebody on it has, each once, by the name of their car. */
  readonly rides: readonly CarRide[];
  /** How many asked for a car, have none and are not here yet. */
  readonly waiting: number;
  /** Somebody of theirs in a car no longer comes, or travels at another time than their car was planned for. */
  readonly isAmiss: boolean;
}

/**
 * The cars of one flight, train or drive (Admin-Travel, D-389): those that somebody on it rides in, and how many still wait
 * for one.
 *
 *   const { rides, waiting } = carsOfTrip(trip, cars);
 */
export function carsOfTrip({ journeys }: Pick<Trip, "journeys">, cars: WeddingCars): TripCars {
  const direction = journeys[0]?.direction ?? "arrival";
  const byGuest = ridesByGuest(cars, direction);
  const onIt = journeys.flatMap(({ people }) => people.map(({ guestId }) => guestId));
  const rideIds = new Set(onIt.map((guestId) => byGuest.get(guestId)?.ride.id));
  const rides = carRides(cars)
    .filter(({ ride }) => rideIds.has(ride.id))
    .sort((one, other) => one.car.name.localeCompare(other.car.name, "en", { numeric: true }));
  const waiting = journeys
    .filter(({ needsPickup, arrivedAt }) => needsPickup && arrivedAt === null)
    .flatMap(stillTravelling)
    .filter(({ guestId }) => !byGuest.has(guestId)).length;
  const isAmiss = rides.some(({ ride }) =>
    ride.people.some((person) => onIt.includes(person.guestId) && needsLook(person)),
  );
  return { rides, waiting, isAmiss };
}

/** Whether everybody on it who still comes has a car or is here, so that there is nobody left to send one for. */
export function hasCars({ journeys }: Pick<Trip, "journeys">, cars: WeddingCars): boolean {
  const byGuest = ridesByGuest(cars, journeys[0]?.direction ?? "arrival");
  return journeys
    .filter(({ arrivedAt }) => arrivedAt === null)
    .flatMap(stillTravelling)
    .every(({ guestId }) => byGuest.has(guestId));
}
