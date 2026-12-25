import {
  figureText,
  formatDay,
  hotelVerificationFieldGroup,
  type HotelVerificationFieldGroup,
  type VerificationQueueItem,
} from "@ampm/core";

import { verificationSourceLabel } from "./hotels-admin.format";
import { checkedAgo } from "./hotels-list.format";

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
 * The page's title: "27 things to check", with "+" while more pages wait; "Nothing to check"; and with
 * Show all, "Every check".
 *
 * @example
 * queueTitle({ count: 27, hasMore: false, isAll: false }); // "27 things to check"
 */
export function queueTitle(queue: {
  /** The rows loaded; null while they load. */
  readonly count: number | null;
  readonly hasMore: boolean;
  readonly isAll: boolean;
}): string {
  if (queue.isAll) return "Every check";
  if (queue.count === null) return "Things to check";
  if (queue.count === 0) return "Nothing to check";
  const count = `${figureText(queue.count)}${queue.hasMore ? "+" : ""}`;
  return `${count} ${queue.count === 1 && !queue.hasMore ? "thing" : "things"} to check`;
}

/** The line under the title: what the list holds and its order. */
export function queueNote(isAll: boolean, dueSoonDays = 30): string {
  return isAll
    ? "The latest check of everything at every active hotel, the first to turn old on top."
    : `Old, or turning old within ${dueSoonDays} days. The oldest come first.`;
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

/** Under a hotel's name on a phone: where it is, and what is to be checked there: "Udaipur, rates". */
export function queueUnderName(
  item: Pick<VerificationQueueItem, "destinationName" | "fieldGroup">,
): string {
  return `${item.destinationName}, ${FIELD_GROUP_LABELS[item.fieldGroup].toLowerCase()}`;
}

/** How it stands on a phone: "Old, checked 145 days ago", "Until 12 Jan 2027, never checked". */
export function queueStanding(
  item: Pick<VerificationQueueItem, "status" | "nextDueAt" | "verifiedAt">,
  now: Date,
): string {
  const checked = item.verifiedAt
    ? `checked ${checkedAgo(item.verifiedAt, now).toLowerCase()}`
    : "never checked";
  return `${queueDueLabel(item)}, ${checked}`;
}

/** What a screen reader hears for a row. */
export function queueRowSummary(item: VerificationQueueItem): string {
  return `${item.hotelName}, ${item.destinationName}. ${FIELD_GROUP_LABELS[item.fieldGroup]}: ${queueDueLabel(item)}.`;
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

/** What waits at one hotel, in the groups' usual order: "Rates, photos and contacts". */
export function waitingAtHotel(
  items: readonly VerificationQueueItem[],
  hotelId: string,
): readonly string[] {
  const rows = hotelQueueRows(items, hotelId);
  return FIELD_GROUPS.filter((group) => rows.has(group)).map((group) => FIELD_GROUP_LABELS[group]);
}
