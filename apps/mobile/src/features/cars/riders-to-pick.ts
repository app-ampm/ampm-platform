import {
  expectedAt,
  hasLeft,
  journeyWithCity,
  stillTravelling,
  type GuestAgeBand,
  type Journey,
  type Rider,
  type TravelDirection,
} from "@ampm/core";

import type { RideSource } from "./ride-target";
import { ridesByGuest } from "./trip-cars";

/** Somebody a car may be sent for. */
export interface RiderPick {
  readonly guestId: string;
  readonly name: string;
  readonly ageBand: GuestAgeBand;
  readonly household: Journey["household"];
  /** What they are on: "6E 2131 from Mumbai, 13:05"; null once they are on nothing that way. */
  readonly journey: string | null;
  readonly isOnTrip: boolean;
  readonly isAsked: boolean;
  /** The other car they are in that way, which they would leave. */
  readonly inCar: string | null;
}

/** The picks of one household on one journey, together. */
export interface PickedHome {
  readonly key: string;
  readonly household: Journey["household"];
  readonly journey: string | null;
  readonly people: readonly RiderPick[];
}

const journeyLine = (journey: Journey): string =>
  [journeyWithCity(journey), expectedAt(journey).time ?? "no time yet"].join(", ");

/** Those in it who are on nothing that way any more, and still come. */
function withoutJourney(
  people: readonly Rider[],
  inIt: ReadonlySet<string>,
  picks: readonly RiderPick[],
): readonly RiderPick[] {
  const known = new Set(picks.map(({ guestId }) => guestId));
  return people
    .filter((one) => inIt.has(one.guestId) && !known.has(one.guestId) && !hasLeft(one))
    .map(({ guestId, name, ageBand, household }) => ({
      ...{ guestId, name, ageBand, household },
      ...{ journey: null, isOnTrip: false, isAsked: false, inCar: null },
    }));
}

/**
 * Whom a ride may be for: those of the flight that was pressed, those who are in it already, and whoever else travels that
 * day, asked for a car and has none (D-389). Those who have none come first, and nobody who said that they do not come or
 * is here already.
 */
export function ridersToPick(
  { target, journeys, cars }: RideSource,
  direction: TravelDirection,
): readonly RiderPick[] {
  if (!target) return [];
  const { ride, day, trip } = target;
  const byGuest = ridesByGuest(cars, direction);
  const inIt = new Set(ride?.direction === direction ? ride.people.map((one) => one.guestId) : []);
  const tripIds = new Set(trip.map(({ id }) => id));
  const picks = journeys
    .filter((journey) => journey.direction === direction)
    .flatMap((journey) =>
      stillTravelling(journey).flatMap(({ guestId, name, ageBand }): RiderPick[] => {
        const other = byGuest.get(guestId);
        const isElsewhere = other !== undefined && !inIt.has(guestId);
        const isOnTrip = tripIds.has(journey.id);
        const isWaiting = journey.date === day && journey.needsPickup && !isElsewhere;
        const isToFetch = journey.arrivedAt === null && (isOnTrip || isWaiting);
        if (!isToFetch && !inIt.has(guestId)) return [];
        return [
          {
            ...{ guestId, name, ageBand, isOnTrip },
            household: journey.household,
            journey: journeyLine(journey),
            isAsked: journey.needsPickup,
            inCar: isElsewhere ? other.car.name : null,
          },
        ];
      }),
    );
  const all = [...picks, ...withoutJourney(ride?.people ?? [], inIt, picks)];
  // Whoever is in another car already comes after those who still need one.
  return [...all.filter(({ inCar }) => !inCar), ...all.filter(({ inCar }) => inCar)];
}

/** The picks by household and what they are on, in the order they came. */
export function byHome(picks: readonly RiderPick[]): readonly PickedHome[] {
  const homes = new Map<string, PickedHome>();
  for (const pick of picks) {
    const { household, journey } = pick;
    const key = `${household.id}|${journey ?? ""}`;
    const home = homes.get(key);
    homes.set(key, { key, household, journey, people: [...(home?.people ?? []), pick] });
  }
  return [...homes.values()];
}
