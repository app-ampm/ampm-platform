import type { HotelInfoRequestsToReview } from "@ampm/api-client";
import {
  formatNearDay,
  type DestinationListItemView,
  type HotelStaffView,
  type StaffDashboard,
  type VerificationQueueItem,
} from "@ampm/core";

/*
 * The hotels page's lines (Admin-Hotels). The catalogue's list says no total, so the title counts the
 * hotels filed under each destination. No fetching, no rules.
 */

function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The page's title: "200 hotels", or "Hotels" until the destinations have loaded.
 *
 *   hotelsTitle(destinations.data); // "200 hotels"
 */
export function hotelsTitle(destinations: readonly DestinationListItemView[] | undefined): string {
  if (!destinations) return "Hotels";
  const total = destinations.reduce((sum, destination) => sum + destination.hotelCount, 0);
  return counted(total, "hotel", "hotels");
}

/** "3 hotel forms to read", with a "+" past a page; null when none waits or the count is not known. */
export function formsToRead(toReview: HotelInfoRequestsToReview | undefined): string | null {
  if (!toReview || toReview.count === 0) return null;
  const plus = toReview.isCapped ? "+" : "";
  const isOne = toReview.count === 1 && !toReview.isCapped;
  return `${toReview.count}${plus} hotel ${isOne ? "form" : "forms"} to read`;
}

/** Under the title: "In 14 destinations. 3 hotel forms to read." */
export function hotelsSubtitle(
  destinations: readonly DestinationListItemView[] | undefined,
  toReview: HotelInfoRequestsToReview | undefined,
): string | undefined {
  const places = (destinations ?? []).filter((destination) => destination.hotelCount > 0).length;
  const forms = formsToRead(toReview);
  const parts = [
    places > 0 ? `In ${counted(places, "destination", "destinations")}` : null,
    forms,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return undefined;
  return parts.length === 1 ? parts[0] : `${parts.join(". ")}.`;
}

/** "27 hotels have rates older than 120 days". */
export function oldRatesTitle(count: number, maxAgeDays: number): string {
  return `${count} ${count === 1 ? "hotel has" : "hotels have"} rates older than ${maxAgeDays} days`;
}

/** A hotel's rooms: "80 rooms", or null when the hotel has not given them. */
export function roomsLabel(hotel: Pick<HotelStaffView, "totalRooms">): string | null {
  return hotel.totalRooms === null ? null : counted(hotel.totalRooms, "room", "rooms");
}

/** "1 hotel", "12 hotels", "None". */
export function hotelCountWords(count: number): string {
  return count === 0 ? "None" : counted(count, "hotel", "hotels");
}

/** Under a hotel's name: "Udaipur, 84 rooms", or what is known of it. */
export function hotelUnderName(
  hotel: Pick<HotelStaffView, "totalRooms">,
  place: string | null,
): string | undefined {
  return [place, roomsLabel(hotel)].filter(Boolean).join(", ") || undefined;
}

/** How a hotel's rates stand: old since a day, good, or not known to this reader. */
export type RatesStanding =
  | { readonly kind: "old"; readonly verifiedAt: string | null | undefined }
  | { readonly kind: "good" }
  | { readonly kind: "unknown" };

export type OldRates = (hotelId: string) => RatesStanding;

/**
 * How each hotel's rates stand, by the queue of checks. A hotel the queue does not name is good only once the whole
 * queue is here, so a tick is never a guess.
 *
 *   oldRatesOf({ items: queue.items, isWhole: !queue.hasMore, isAllOld: false })(hotel.id);
 */
export function oldRatesOf(queue: {
  readonly items: readonly VerificationQueueItem[];
  readonly isWhole: boolean;
  /** The list shows only hotels with old rates. */
  readonly isAllOld: boolean;
}): OldRates {
  const old = new Map(
    queue.items
      .filter(({ fieldGroup, status }) => fieldGroup === "rates" && status === "stale")
      .map(({ hotelId, verifiedAt }) => [hotelId, verifiedAt]),
  );
  return (hotelId) => {
    if (old.has(hotelId) || queue.isAllOld) return { kind: "old", verifiedAt: old.get(hotelId) };
    return { kind: queue.isWhole ? "good" : "unknown" };
  };
}

/**
 * When a hotel was last checked, in its row (AHotelsTeam): "2 December" with a tick, "Old rates, 14 June" in gold once
 * its rates are too old, "Not yet" in gold for one that was never checked.
 */
export function hotelChecked(
  { lastVerifiedAt }: Pick<HotelStaffView, "lastVerifiedAt">,
  rates: RatesStanding,
  now: Date,
): { readonly label: string; readonly tone: "success" | "danger" | "neutral" } {
  if (rates.kind === "old") {
    if (rates.verifiedAt === undefined) return { label: "Old rates", tone: "danger" };
    const day = rates.verifiedAt ? formatNearDay(rates.verifiedAt, now) : "never checked";
    return { label: `Old rates, ${day}`, tone: "danger" };
  }
  if (!lastVerifiedAt) return { label: "Not yet", tone: "danger" };
  return {
    label: formatNearDay(lastVerifiedAt, now),
    tone: rates.kind === "good" ? "success" : "neutral",
  };
}

/** The line under the title: "48 hotels. 27 need fresh rates. 3 hotel forms to read." */
export function hotelsNote(
  destinations: readonly DestinationListItemView[] | undefined,
  counts: StaffDashboard["hotels"] | undefined,
  toReview: HotelInfoRequestsToReview | undefined,
): string | undefined {
  const old = counts?.staleRates ?? 0;
  const parts = [
    destinations ? hotelsTitle(destinations) : null,
    old > 0 ? `${old} ${old === 1 ? "needs" : "need"} fresh rates` : null,
    formsToRead(toReview),
  ].filter((part) => part !== null);
  return parts.length === 0 ? undefined : `${parts.join(". ")}.`;
}
