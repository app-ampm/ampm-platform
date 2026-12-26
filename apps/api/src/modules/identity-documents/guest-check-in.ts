import { addDays } from "@ampm/core";

/** One guest's nights in one room. */
export interface GuestNights {
  readonly guestId: string;
  readonly checkIn: string;
  readonly checkOut: string;
}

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
 * The day by which a guest's document is to be gone: so many days after they leave their last room, or after the wedding
 * for one with no room.
 *
 * @example
 * keptUntil([], "2027-02-14", 30); // "2027-03-16"
 */
export function keptUntil(
  nights: readonly GuestNights[],
  weddingEnds: string,
  days: number,
): string {
  const leaves = nights.map(({ checkOut }) => checkOut).sort();
  return addDays(leaves.at(-1) ?? weddingEnds, days);
}
