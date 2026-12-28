import { addDays, type IdentityWay } from "@ampm/core";

/** That somebody made or changed a room, or who sleeps in it. */
export interface RoomChange {
  readonly by: string | null;
  readonly at: Date;
}

/** One guest's nights in one room. */
export interface GuestNights {
  readonly guestId: string;
  readonly checkIn: string;
  readonly checkOut: string;
  /** The day the hotel's desk gave them the key; null until it has. */
  readonly cameOn: string | null;
  /** Who made it and who changed it last, the room and the guest's place in it alike. */
  readonly changes: readonly RoomChange[];
}

/** A wedding's first and last day. */
export interface WeddingDays {
  readonly from: string;
  readonly to: string;
}

/** The first guests come about a week before the wedding, and the last are checked in the day after it at most. */
const COME_BEFORE_DAYS = 7;

const isAround = ({ from, to }: WeddingDays, today: string): boolean =>
  addDays(from, -COME_BEFORE_DAYS) <= today && today <= addDays(to, 1);

const DAY_MS = 24 * 60 * 60_000;

/** The last day somebody is checking in: the day they came, or the day after their room opened when that is sooner. */
const lastDay = ({ checkIn, cameOn }: GuestNights): string => {
  const dayAfter = addDays(checkIn, 1);
  return cameOn !== null && cameOn < dayAfter ? cameOn : dayAfter;
};

/**
 * Who is checking in on this day (permission-matrix §5.10, "check-in only"), with what was changed of the rooms they
 * come to: from the day before a room of theirs opens to the day after, since many arrive past midnight, or to the end
 * of the day they were checked in (D-423). Nobody is outside the wedding's own days, whatever a room says.
 *
 * @example
 * const wedding = { from: "2027-02-13", to: "2027-02-14" };
 * const stay = { guestId, checkIn: "2027-02-12", checkOut: "2027-02-14", cameOn: null, changes: [] };
 * checkingIn([stay], wedding, "2027-02-13").has(guestId); // true
 */
export function checkingIn(
  nights: readonly GuestNights[],
  wedding: WeddingDays,
  today: string,
): ReadonlyMap<string, readonly RoomChange[]> {
  const coming = new Map<string, readonly RoomChange[]>();
  if (!isAround(wedding, today)) return coming;
  for (const stay of nights) {
    if (addDays(stay.checkIn, -1) > today || today > lastDay(stay)) continue;
    coming.set(stay.guestId, [...(coming.get(stay.guestId) ?? []), ...stay.changes]);
  }
  return coming;
}

/**
 * Whether this person says why they open a guest's document: a Super Admin always, and at a check-in one who made or
 * changed the guest's room within the last day, so that nobody opens one without a word by arranging the check-in.
 *
 * @example
 * asksWhy("check_in", [{ by: me, at: anHourAgo }], me); // true
 */
export function asksWhy(
  way: IdentityWay,
  changes: readonly RoomChange[],
  userId: string,
  now = new Date(),
): boolean {
  if (way !== "check_in") return way === "break_glass";
  return changes.some(({ by, at }) => by === userId && now.getTime() - at.getTime() < DAY_MS);
}

/** The last of these changes, as an event keeps it: who made it and when. */
export function lastChange(
  changes: readonly RoomChange[],
): { readonly changedBy: string | null; readonly changedAt: string } | null {
  const [last] = [...changes].sort((a, b) => b.at.getTime() - a.at.getTime());
  return last ? { changedBy: last.by, changedAt: last.at.toISOString() } : null;
}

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
