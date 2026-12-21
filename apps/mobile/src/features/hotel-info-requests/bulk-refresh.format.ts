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
  if (item.email === "queued") return "Emailed to the person who had the last one.";
  if (!item.hasRecipient) return "We have no email for this hotel. Copy the link to send it.";
  if (item.email === "mode_off") return "Not emailed, because hotel forms are off. Copy the link.";
  if (item.email === "mode_test_only")
    return "Not emailed, because only test forms are emailed for now. Copy the link.";
  if (item.email === "failed") return "The email did not go. Copy the link.";
  return "Not emailed. Copy the link to send it.";
}

const SKIPPED: Readonly<Record<"live_request" | "unknown_hotel" | "failed", string>> = {
  live_request: "Left out, because it already has a form",
  unknown_hotel: "Left out, because it is no longer in our list",
  failed: "The form could not be made. Try it again on its own",
};

/**
 * One line of the answer in words: a created request's email, or why a hotel was skipped (naming the
 * live request that holds it when known).
 *
 * @example
 * bulkLineText(item); // "Left out, because it already has a form (HIR-2026-0007)"
 */
export function bulkLineText(item: HotelInfoRequestBulkItem): string {
  if (item.outcome === "created") return createdEmailText(item);
  const reason = SKIPPED[item.reason];
  return item.reference ? `${reason} (${item.reference})` : reason;
}

/** "2 forms made, 1 left out": the answer's first line. */
export function bulkSummaryText(items: readonly HotelInfoRequestBulkItem[]): string {
  const created = items.filter((item) => item.outcome === "created").length;
  const skipped = items.length - created;
  const made = `${created} ${created === 1 ? "form" : "forms"} made`;
  return skipped === 0 ? made : `${made}, ${skipped} left out`;
}
