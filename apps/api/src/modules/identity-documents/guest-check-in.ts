import { addDays } from "@ampm/core";

/** One guest's nights in one room. */
export interface GuestNights {
  readonly guestId: string;
  readonly checkIn: string;
  readonly checkOut: string;
}

/** How long an identity document is kept once the guest has left, unless AMPM decides otherwise (R12). */
export const IDENTITY_KEPT_DAYS = 30;

/**
 * Who is checking in on this day (permission-matrix §5.10, "check-in only"): from the day before a room of theirs opens
 * to the day after, since many arrive past midnight.
 *
 * @example
 * checkingIn([{ guestId, checkIn: "2027-02-12", checkOut: "2027-02-14" }], "2027-02-13").has(guestId); // true
 */
export const checkingIn = (nights: readonly GuestNights[], today: string): ReadonlySet<string> =>
  new Set(
    nights
      .filter(({ checkIn }) => addDays(checkIn, -1) <= today && today <= addDays(checkIn, 1))
      .map(({ guestId }) => guestId),
  );

/**
 * From which day it may be proposed that a guest's document goes: so many days after they leave their last room, or
 * after the wedding for one with no room.
 *
 * @example
 * keptUntil([], "2027-02-14"); // "2027-03-16"
 */
export function keptUntil(nights: readonly GuestNights[], weddingEnds: string): string {
  const leaves = nights.map(({ checkOut }) => checkOut).sort();
  return addDays(leaves.at(-1) ?? weddingEnds, IDENTITY_KEPT_DAYS);
}
