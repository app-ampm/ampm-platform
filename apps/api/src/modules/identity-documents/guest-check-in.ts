import { addDays } from "@ampm/core";

/** One guest's nights in one room. */
export interface GuestNights {
  readonly guestId: string;
  readonly checkIn: string;
  readonly checkOut: string;
  /** The day the hotel's desk gave them the key; null until it has. */
  readonly cameOn: string | null;
}

/** The last day somebody is checking in: the day they came, or the day after their room opened when that is sooner. */
const lastDay = ({ checkIn, cameOn }: GuestNights): string => {
  const dayAfter = addDays(checkIn, 1);
  return cameOn !== null && cameOn < dayAfter ? cameOn : dayAfter;
};

/**
 * Who is checking in on this day (permission-matrix §5.10, "check-in only"): from the day before a room of theirs opens
 * to the day after, since many arrive past midnight, or to the end of the day they were checked in (D-423).
 *
 * @example
 * checkingIn([{ guestId, checkIn: "2027-02-12", checkOut: "2027-02-14", cameOn: null }], "2027-02-13").has(guestId); // true
 */
export const checkingIn = (nights: readonly GuestNights[], today: string): ReadonlySet<string> =>
  new Set(
    nights
      .filter((stay) => addDays(stay.checkIn, -1) <= today && today <= lastDay(stay))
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
