import {
  HOTEL_INFO_REQUEST_BULK_MAX,
  type HotelInfoRequestBulkItem,
  type HotelStaffView,
} from "@ampm/core";

/*
 * The words of "Request updates" (Slice 14, D-201): which hotels the search keeps, and what each line of
 * the answer says. Every line names its hotel; a created one its reference and its email, a skipped one
 * why.
 */

/**
 * The hotels whose name holds the search, case ignored; every hotel for an empty search.
 *
 * @example
 * hotelsMatching(hotels, "lake"); // the Lakeside Palace, the Lake View …
 */
export function hotelsMatching(
  hotels: readonly HotelStaffView[],
  search: string,
): readonly HotelStaffView[] {
  const needle = search.trim().toLowerCase();
  if (needle === "") return hotels;
  return hotels.filter((hotel) => hotel.name.toLowerCase().includes(needle));
}

/** "3 of 25 chosen", so staff see the cap before they meet it. */
export function chosenText(count: number): string {
  return `${count} of ${HOTEL_INFO_REQUEST_BULK_MAX} chosen`;
}

/** What became of a created request's email, or why there was none. */
function createdEmailText(item: Extract<HotelInfoRequestBulkItem, { outcome: "created" }>): string {
  if (item.email === "queued") return "Emailed to the hotel's last recipient.";
  if (!item.hasRecipient) return "No recipient on file: copy the link to send it.";
  if (item.email === "mode_off") return "Not emailed: the hotel form is off. Copy the link.";
  if (item.email === "mode_test_only") return "Not emailed: test mode. Copy the link.";
  if (item.email === "failed") return "The email could not be queued. Copy the link.";
  return "Not emailed. Copy the link to send it.";
}

const SKIPPED: Readonly<Record<"live_request" | "unknown_hotel" | "failed", string>> = {
  live_request: "Skipped: it already has a live request",
  unknown_hotel: "Skipped: this hotel is no longer in the catalogue",
  failed: "Skipped: the request could not be created. Try it again on its own",
};

/**
 * One line of the answer in words: a created request's email, or why a hotel was skipped (naming the
 * live request that holds it when known).
 *
 * @example
 * bulkLineText(item); // "Skipped: it already has a live request (HIR-2026-0007)"
 */
export function bulkLineText(item: HotelInfoRequestBulkItem): string {
  if (item.outcome === "created") return createdEmailText(item);
  const reason = SKIPPED[item.reason];
  return item.reference ? `${reason} (${item.reference})` : reason;
}

/** "2 requests created, 1 skipped": the answer's first line. */
export function bulkSummaryText(items: readonly HotelInfoRequestBulkItem[]): string {
  const created = items.filter((item) => item.outcome === "created").length;
  const skipped = items.length - created;
  const made = `${created} ${created === 1 ? "request" : "requests"} created`;
  return skipped === 0 ? made : `${made}, ${skipped} skipped`;
}
