import { hasLeft, type GuestAgeBand, type Ride, type Rider } from "./schemas";

type When = Pick<Ride, "date" | "time" | "minutes">;

const MINUTE_MS = 60 * 1000;

/** When a car is there for its guests, in minutes from one fixed moment, on the clock where the wedding is. */
const startOf = ({ date, time }: Pick<When, "date" | "time">): number =>
  Date.parse(`${date}T${time}:00.000Z`) / MINUTE_MS;

/**
 * When a car is back, which may be past midnight.
 *
 * @example
 * backAt({ date: "2027-02-12", time: "23:10", minutes: 120 }); // { date: "2027-02-13", time: "01:10" }
 */
export function backAt(ride: When): Pick<When, "date" | "time"> {
  const back = new Date((startOf(ride) + ride.minutes) * MINUTE_MS).toISOString();
  return { date: back.slice(0, 10), time: back.slice(11, 16) };
}

/**
 * Whether one car would be out on both at once. It may leave again the minute it is back.
 *
 * @example
 * ridesMeet({ date, time: "13:05", minutes: 120 }, { date, time: "15:05", minutes: 60 }); // false
 */
export const ridesMeet = (one: When, other: When): boolean =>
  startOf(one) < startOf(other) + other.minutes && startOf(other) < startOf(one) + one.minutes;

/** How many seats people take: a baby rides on a lap. */
export const seatsNeeded = (people: readonly { readonly ageBand: GuestAgeBand }[]): number =>
  people.filter(({ ageBand }) => ageBand !== "infant").length;

/** Whether the team has to look at somebody again: they no longer come, or their journey isn't the one it was (AC-11.3). */
export const needsLook = (person: Pick<Rider, "standing" | "change">): boolean =>
  hasLeft(person) || person.change !== null;
