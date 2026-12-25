import type { HotelInfoRequestsToReview } from "@ampm/api-client";
import {
  formatDay,
  type DestinationListItemView,
  type HotelStaffView,
  type StaffDashboard,
  type VerificationQueueItem,
} from "@ampm/core";

import { STATUS_LABELS } from "./hotel-catalogue-filters";

/*
 * The hotels page's lines (Admin-Hotels). The catalogue's list says no total, so the title counts the
 * hotels filed under each destination. No fetching, no rules.
 */

const MS_PER_DAY = 86_400_000;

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

/** How long ago something was checked, in days: "Today", "Yesterday", "145 days ago". */
export function checkedAgo(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - Date.parse(iso)) / MS_PER_DAY);
  if (days <= 0) return "Today";
  return days === 1 ? "Yesterday" : `${days} days ago`;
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

/** How a hotel stands, on a phone: "Checked 3 days ago", or "Draft, never checked". */
export function hotelStanding(
  { status, lastVerifiedAt }: Pick<HotelStaffView, "status" | "lastVerifiedAt">,
  now: Date,
): string {
  const checked = lastVerifiedAt
    ? `Checked ${checkedAgo(lastVerifiedAt, now).toLowerCase()}`
    : "Never checked";
  if (status === "active") return checked;
  return `${STATUS_LABELS[status]}, ${checked.toLowerCase()}`;
}

/**
 * The line under the title in the team's new look: "In 14 destinations. 27 have rates older than 120 days. 3 hotel forms
 * to read."
 */
export function hotelsNote(
  destinations: readonly DestinationListItemView[] | undefined,
  counts: StaffDashboard["hotels"] | undefined,
  toReview: HotelInfoRequestsToReview | undefined,
): string | undefined {
  const places = (destinations ?? []).filter(({ hotelCount }) => hotelCount > 0).length;
  const old = counts?.staleRates ?? 0;
  const parts = [
    places > 0 ? `In ${counted(places, "destination", "destinations")}` : null,
    counts && old > 0
      ? `${old} ${old === 1 ? "has" : "have"} rates older than ${counts.maxAgeDays} days`
      : null,
    formsToRead(toReview),
  ].filter((part) => part !== null);
  return parts.length === 0 ? undefined : `${parts.join(". ")}.`;
}

/** How many hotels a phone's page puts first. */
const OLDEST = 3;

/** The hotels whose rates have turned old, the oldest first, as the queue lists them: the ones to start with. */
export function oldestRates(
  queue: readonly VerificationQueueItem[],
): readonly VerificationQueueItem[] {
  return queue
    .filter(({ fieldGroup, status }) => fieldGroup === "rates" && status === "stale")
    .slice(0, OLDEST);
}

/** "Rates from 14 Jun 2026", or that they were never checked. */
export function oldRatesWords({ verifiedAt }: Pick<VerificationQueueItem, "verifiedAt">): string {
  return verifiedAt ? `Rates from ${formatDay(verifiedAt)}` : "Rates never checked";
}
