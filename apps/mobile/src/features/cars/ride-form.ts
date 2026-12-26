import {
  backAt,
  CLOCK_TIME,
  expectedAt,
  hasLeft,
  isIsoDate,
  RIDE_MINUTES,
  ridesMeet,
  seatsNeeded,
  type Car,
  type GuestAgeBand,
  type Journey,
  type Ride,
  type RideInput,
  type TravelDirection,
  type WeddingCars,
} from "@ampm/core";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { outWords, seatsWords } from "./cars.format";
import type { RideSource, RideTarget } from "./ride-target";
import { ridersToPick, type RiderPick } from "./riders-to-pick";

/* What the form for a car's ride holds and sends (TW-56, D-389). No fetching. */

export interface RideDraft {
  readonly carId: string | null;
  readonly direction: TravelDirection;
  readonly date: string;
  readonly time: string;
  readonly minutes: number;
  readonly notes: string;
  readonly guestIds: readonly string[];
}

export type RideField = "guestIds" | "date" | "time" | "carId";
export const RIDE_FIELD_ORDER = [
  "guestIds",
  "date",
  "time",
  "carId",
] as const satisfies readonly RideField[];
export const RIDE_LABELS: Readonly<Record<RideField, string>> = {
  guestIds: "Who goes",
  date: "Day",
  time: "Time",
  carId: "Car",
};
export type RideErrors = Readonly<Partial<Record<RideField, string | undefined>>>;

const USUAL_MINUTES = 120;
/** How long before it leaves they are picked up: a flight wants two hours at the airport, and an hour to get there. */
const AHEAD: Readonly<Record<Journey["mode"], number>> = { flight: 180, train: 90, road: 0 };

/** When a car is there for a journey as it is expected now: as it lands; before it leaves, in good time. */
export function whenFor(
  journey: Pick<Journey, "direction" | "mode" | "date" | "time" | "lateBy">,
): Pick<RideDraft, "date" | "time"> {
  const { direction, mode } = journey;
  const { date, time } = expectedAt(journey);
  if (time === null) return { date, time: "" };
  return direction === "arrival" ? { date, time } : backAt({ date, time, minutes: -AHEAD[mode] });
}

const isFreeFor = (
  car: Car,
  when: Pick<RideDraft, "date" | "time" | "minutes">,
  { rides }: WeddingCars,
): boolean => !rides.some((ride) => ride.carId === car.id && ridesMeet(ride, when));

/** The smallest car that is free then and has a seat for each of them; null when none is. */
function carFor(
  people: readonly { readonly ageBand: GuestAgeBand }[],
  when: Pick<RideDraft, "date" | "time" | "minutes">,
  cars: WeddingCars,
): string | null {
  const seats = seatsNeeded(people);
  if (seats === 0 || !CLOCK_TIME.test(when.time)) return null;
  const fits = cars.cars.filter((car) => car.seats >= seats && isFreeFor(car, when, cars));
  return [...fits].sort((one, other) => one.seats - other.seats)[0]?.id ?? null;
}

/** Those of the trip who asked for a car and have none; when nobody asked, those who have none. */
function firstTicked(target: RideTarget, picks: readonly RiderPick[]): readonly RiderPick[] {
  const without = picks.filter((pick) => pick.isOnTrip && pick.inCar === null);
  const asked = without.filter(({ isAsked }) => isAsked);
  return asked.length > 0 ? asked : without;
}

export function draftFromRide({ target, journeys, cars }: RideSource): RideDraft {
  const direction = target?.direction ?? "arrival";
  const blank = { direction, minutes: USUAL_MINUTES, notes: "" };
  if (!target) return { ...blank, carId: null, date: "", time: "", guestIds: [] };
  const { ride, trip, day } = target;
  if (ride) {
    const { carId, date, time, minutes, notes, people } = ride;
    const guestIds = people.filter((one) => !hasLeft(one)).map(({ guestId }) => guestId);
    return { carId, direction, date, time, minutes, notes: notes ?? "", guestIds };
  }
  const picks = firstTicked(target, ridersToPick({ target, journeys, cars }, direction));
  const [first] = trip;
  const when = { ...(first ? whenFor(first) : { date: day, time: "" }), minutes: USUAL_MINUTES };
  return {
    ...blank,
    ...when,
    carId: carFor(picks, when, cars),
    guestIds: picks.map(({ guestId }) => guestId),
  };
}

/** Which car is chosen, and those who would be in it. */
interface Boarding {
  readonly car: Car | null;
  readonly people: readonly { readonly ageBand: GuestAgeBand }[];
}

export function checkRide(
  draft: RideDraft,
  { car, people }: Boarding,
): Record<RideField, string | undefined> {
  const seats = seatsNeeded(people);
  return {
    guestIds: draft.guestIds.length === 0 ? "Tick who goes" : undefined,
    date: isIsoDate(draft.date) ? undefined : "Choose the day",
    time: CLOCK_TIME.test(draft.time) ? undefined : "Enter a time, such as 19:30",
    carId: !car
      ? "Choose a car"
      : seats > car.seats
        ? `${car.name} has ${seatsWords(car.seats)}, and these are ${seats}`
        : undefined,
  };
}

export const rideBody = ({ carId, ...draft }: RideDraft): RideInput => ({
  ...draft,
  carId: carId ?? "",
  notes: textOrNull(withoutNul(draft.notes)),
  guestIds: [...draft.guestIds],
});

/** The cars to choose from, with where each is at that time. */
export function carChoices(
  { cars, rides }: WeddingCars,
  draft: Pick<RideDraft, "date" | "time" | "minutes">,
  own: Ride | null,
) {
  const isWhen = isIsoDate(draft.date) && CLOCK_TIME.test(draft.time);
  return cars.map((car) => {
    const out = rides.find(
      (ride) => isWhen && ride.id !== own?.id && ride.carId === car.id && ridesMeet(ride, draft),
    );
    const about = [car.driverName, out && `Out from ${outWords(out)} then`];
    return {
      value: car.id,
      label: `${car.name}, ${seatsWords(car.seats)}`,
      description: about.filter(Boolean).join(". ") || undefined,
    };
  });
}

/** When the car is back, once it is known when it goes: "Back by 15:05". */
export function backWords(draft: Pick<RideDraft, "date" | "time" | "minutes">): string {
  if (!isIsoDate(draft.date) || !CLOCK_TIME.test(draft.time)) {
    return "Until it is back and can go again";
  }
  const back = backAt(draft);
  return `Back by ${back.time}${back.date === draft.date ? "" : " the next day"}`;
}

const LENGTHS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600, RIDE_MINUTES.most];

/** How long a car may be away; one that is written down already stays among them. */
export const lengthsWith = (minutes: number): readonly number[] =>
  [...new Set([...LENGTHS, minutes])].sort((one, other) => one - other);
