import {
  capitalised,
  figureText,
  formatDay,
  formatNearDay,
  hotelVerificationFieldGroup,
  listInWords,
  type HotelVerificationFieldGroup,
  type StaffDashboard,
  type VerificationQueueItem,
} from "@ampm/core";

import type { PageFigure } from "@/components/page-figures";

import { verificationSourceLabel } from "./hotels-admin.format";

/*
 * The words of the checks queue (Admin-Checks, TW-24): what is to be checked, when it was last checked and
 * by whom, and the hotel to start with. No fetching, no rules.
 */

/** Each group's name on the queue and the record sheet (TW-24; policies are the booking terms). */
export const FIELD_GROUP_LABELS: Record<HotelVerificationFieldGroup, string> = {
  profile: "About the hotel",
  rooms: "Rooms",
  venues: "Venues",
  rates: "Rates",
  availability: "Free dates",
  media: "Photos",
  contacts: "Contacts",
  policies: "Booking terms",
};

export const FIELD_GROUPS: readonly HotelVerificationFieldGroup[] =
  hotelVerificationFieldGroup.options;

/**
 * The line under the title (AChecks): how many hotels have old rates, or that none has; and with Show all, what the list
 * holds instead.
 *
 *   queueNote({ isAll: false, counts: { staleRates: 27, maxAgeDays: 90 } }); // "27 hotels were checked more than 90 days ago"
 */
export function queueNote({
  isAll,
  counts,
}: {
  readonly isAll: boolean;
  readonly counts: StaffDashboard["hotels"] | undefined;
}): string | undefined {
  if (isAll) return "The latest check of everything at every active hotel";
  if (!counts) return undefined;
  const { staleRates, maxAgeDays } = counts;
  if (staleRates === 0) return `Every hotel’s rates were checked in the last ${maxAgeDays} days`;
  return `${staleRates} ${staleRates === 1 ? "hotel was" : "hotels were"} checked more than ${maxAgeDays} days ago`;
}

/**
 * The page's figures (AChecks): what is old, what soon will be, and at how many hotels; with a "+" where the queue has
 * more than what is loaded, which is sorted with the oldest first.
 */
export function queueFigures(queue: {
  readonly items: readonly VerificationQueueItem[];
  readonly hasMore: boolean;
  readonly dueSoonDays: number | undefined;
}): PageFigure[] {
  const old = queue.items.filter(({ status }) => status === "stale").length;
  const soon = queue.items.length - old;
  const hotels = new Set(queue.items.map(({ hotelId }) => hotelId)).size;
  const more = queue.hasMore ? "+" : "";
  return [
    // Past the last old one the count is whole, whatever is still to load.
    { key: "old", value: `${figureText(old)}${soon === 0 ? more : ""}`, note: "Old" },
    {
      key: "soon",
      value: `${figureText(soon)}${more}`,
      note: `Old within ${queue.dueSoonDays ?? 30} days`,
    },
    {
      key: "hotels",
      value: `${figureText(hotels)}${more}`,
      note: hotels === 1 && !more ? "Hotel to ring" : "Hotels to ring",
    },
  ];
}

/**
 * When a row turns old, as its chip says: "Old" once it has, otherwise "Until 12 Jan 2027".
 *
 * @example
 * queueDueLabel({ ...item, status: "stale" }); // "Old"
 */
export function queueDueLabel(item: Pick<VerificationQueueItem, "status" | "nextDueAt">): string {
  if (item.status === "stale") return "Old";
  return item.nextDueAt ? `Until ${formatDay(item.nextDueAt)}` : "No end date";
}

/** Who last checked a row: their name, or "AMPM" for one the system or a hotel's form recorded. */
export function verifierName(item: Pick<VerificationQueueItem, "verifiedByName">): string {
  return item.verifiedByName ?? "AMPM";
}

/** Who checked it and how, under the day: "Asha Admin, by phone", "From the hotel’s form". */
export function checkedByText(
  item: Pick<VerificationQueueItem, "verifiedByName" | "source">,
): string {
  if (item.source === "hotel_form") return "From the hotel’s form";
  const how = item.source ? `, by ${verificationSourceLabel(item.source).toLowerCase()}` : "";
  return `${verifierName(item)}${how}`;
}

/** The loaded rows of one hotel, by field group: what the record sheet marks as waiting. */
export function hotelQueueRows(
  items: readonly VerificationQueueItem[],
  hotelId: string,
): ReadonlyMap<HotelVerificationFieldGroup, VerificationQueueItem> {
  return new Map(
    items.filter((item) => item.hotelId === hotelId).map((item) => [item.fieldGroup, item]),
  );
}

const MS_PER_DAY = 86_400_000;

/** How many days ago something was; less than nought for what is still to come. */
const daysFrom = (iso: string, now: Date): number => (now.getTime() - Date.parse(iso)) / MS_PER_DAY;

/** "199 days old", "Old in 6 days", "Never checked", or until when a check still holds. */
function ageWords(
  {
    status,
    verifiedAt,
    nextDueAt,
  }: Pick<VerificationQueueItem, "status" | "verifiedAt" | "nextDueAt">,
  now: Date,
): string {
  if (!verifiedAt) return "Never checked";
  if (status === "stale") {
    const days = Math.floor(daysFrom(verifiedAt, now));
    return `${days} ${days === 1 ? "day" : "days"} old`;
  }
  if (!nextDueAt) return "No end date";
  const left = Math.ceil(-daysFrom(nextDueAt, now));
  if (left <= 0) return "Old today";
  return left === 1 ? "Old tomorrow" : `Old in ${left} days`;
}

/** A row of the page: one hotel with what is to be checked there, or one check while every check is shown. */
export interface HotelToCheck {
  readonly key: string;
  readonly hotelId: string;
  readonly hotelName: string;
  /** What is to be checked, the first to turn old first. */
  readonly groups: readonly HotelVerificationFieldGroup[];
  /** Where it is and what is to be checked: "Udaipur. Rates and photos". */
  readonly what: string;
  /** The same as a sentence with who checked last, for the hotel to start with. */
  readonly waiting: string;
  readonly age: string;
  /** "Last: 14 June"; null for what was never checked. */
  readonly last: string | null;
  /** Who made that check, and how. */
  readonly by: string | null;
  /** Nothing to do about it yet: only while every check is shown. */
  readonly isGood: boolean;
}

function toCheck(
  first: VerificationQueueItem,
  groups: readonly HotelVerificationFieldGroup[],
  now: Date,
  dueSoonDays: number,
): HotelToCheck {
  const { hotelId, hotelName, destinationName, verifiedAt, status, nextDueAt } = first;
  const names = groups.map((group) => FIELD_GROUP_LABELS[group].toLowerCase());
  const list = capitalised(
    groups.length === FIELD_GROUPS.length ? "everything" : listInWords(names),
  );
  const isGood =
    status !== "stale" && (nextDueAt === null || -daysFrom(nextDueAt, now) > dueSoonDays);
  const day = verifiedAt ? formatNearDay(verifiedAt, now) : null;
  return {
    key: first.id,
    hotelId,
    hotelName,
    groups,
    what: `${destinationName}. ${list}`,
    waiting: day
      ? `${list}. Last checked ${day}, ${checkedByText(first)}.`
      : `${list}. Never checked.`,
    age: isGood && nextDueAt ? `Until ${formatDay(nextDueAt)}` : ageWords(first, now),
    last: day ? `Last: ${day}` : null,
    by: day ? checkedByText(first) : null,
    isGood,
  };
}

/**
 * The hotels to ring, the one with the oldest check first (AChecks): a hotel is one row however much of it is old. With
 * Show all each check keeps its own row.
 *
 *   hotelsToCheck(queue.items, { now: new Date(), isAll: false, dueSoonDays: 30 })
 */
export function hotelsToCheck(
  items: readonly VerificationQueueItem[],
  {
    now,
    isAll,
    dueSoonDays = 30,
  }: { readonly now: Date; readonly isAll: boolean; readonly dueSoonDays?: number | undefined },
): readonly HotelToCheck[] {
  if (isAll) return items.map((item) => toCheck(item, [item.fieldGroup], now, dueSoonDays));
  const firsts = new Map<string, VerificationQueueItem>();
  for (const item of items) if (!firsts.has(item.hotelId)) firsts.set(item.hotelId, item);
  return [...firsts.values()].map((first) =>
    toCheck(
      first,
      items.filter(({ hotelId }) => hotelId === first.hotelId).map(({ fieldGroup }) => fieldGroup),
      now,
      dueSoonDays,
    ),
  );
}
