import {
  formatDay,
  hotelVerificationFieldGroup,
  type HotelVerificationFieldGroup,
  type VerificationQueueItem,
} from "@ampm/core";

/** Each field group's name on the queue and the record sheet (TW-24; policies are the booking terms). */
export const FIELD_GROUP_LABELS: Record<HotelVerificationFieldGroup, string> = {
  profile: "Profile",
  rooms: "Rooms",
  venues: "Venues",
  rates: "Rates",
  availability: "Availability",
  media: "Media",
  contacts: "Contacts",
  policies: "Booking terms",
};

export const FIELD_GROUPS: readonly HotelVerificationFieldGroup[] =
  hotelVerificationFieldGroup.options;

/**
 * When a row is due, as its chip says: "Stale" for a group past its age, otherwise "Due 12 Jan 2027".
 *
 * @example
 * queueDueLabel({ ...item, status: "stale" }); // "Stale"
 */
export function queueDueLabel(item: Pick<VerificationQueueItem, "status" | "nextDueAt">): string {
  if (item.status === "stale") return "Stale";
  return item.nextDueAt ? `Due ${formatDay(item.nextDueAt)}` : "No due date";
}

/** Who last verified a row: their name, or "AMPM" for one the system or a hotel form recorded. */
export function verifierName(item: Pick<VerificationQueueItem, "verifiedByName">): string {
  return item.verifiedByName ?? "AMPM";
}

/** "Verified 14 Oct 2026 by Asha Admin", or "Never dated" for a row with no date. */
export function lastVerifiedText(
  item: Pick<VerificationQueueItem, "verifiedAt" | "verifiedByName">,
): string {
  if (!item.verifiedAt) return "Never dated";
  return `${formatDay(item.verifiedAt)} · ${verifierName(item)}`;
}

/** What a screen reader hears for a row. */
export function queueRowSummary(item: VerificationQueueItem): string {
  return `${item.hotelName}, ${item.destinationName}. ${FIELD_GROUP_LABELS[item.fieldGroup]}: ${queueDueLabel(item)}.`;
}

/** The loaded rows of one hotel, by field group: what the record sheet marks as queued. */
export function hotelQueueRows(
  items: readonly VerificationQueueItem[],
  hotelId: string,
): ReadonlyMap<HotelVerificationFieldGroup, VerificationQueueItem> {
  return new Map(
    items.filter((item) => item.hotelId === hotelId).map((item) => [item.fieldGroup, item]),
  );
}
