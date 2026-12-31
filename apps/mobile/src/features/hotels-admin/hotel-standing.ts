import { formatNearDay, type HotelStaffDetailView, type MediaAssetView } from "@ampm/core";

import { clientReadiness, type ReadinessLine } from "./hotel-readiness";
import type { DatedVerification } from "./hotels-admin.format";

/*
 * How a hotel stands with its clients, for the ivory card of its page (AHotelEdit's "Everything’s filled in"): the
 * one thing to see to next, or that there is nothing. It reads what the page has already loaded. Pure.
 */

export interface StandingFacts {
  readonly hotel: Pick<
    HotelStaffDetailView,
    "status" | "descriptionClient" | "destination" | "rooms" | "venues"
  >;
  /** Every photo of the hotel; undefined while they load and for a reader the server gives none. */
  readonly photos: readonly MediaAssetView[] | undefined;
  /** The newest check of its rates; null for a hotel never checked, undefined while that is not known. */
  readonly rates: DatedVerification | null | undefined;
}

export interface HotelStanding {
  readonly title: string;
  readonly text: string;
  /** What it still needs, a line each. */
  readonly missing: readonly ReadinessLine[];
  /** Where the next thing is done: its form, its photos, its rates; null when it is on this page or nothing is left. */
  readonly next: "form" | "photos" | "rates" | null;
}

/** "Rates were checked on 2 November.": the age of what clients pay, wherever the hotel is spoken of. */
function ratesLine(rates: StandingFacts["rates"], now: Date): string {
  if (rates === undefined) return "";
  if (rates === null) return "Its rates aren’t checked yet, so they see no price.";
  if (rates.status === "stale") {
    return `Its rates turned old${rates.nextDueAt ? ` on ${formatNearDay(rates.nextDueAt, now)}` : ""}.`;
  }
  return `Rates were checked on ${formatNearDay(rates.verifiedAt, now)}.`;
}

/** The page a missing thing is added on; rooms and venues are added on the hotel's own. */
function placeOf(missing: readonly ReadinessLine[]): HotelStanding["next"] {
  if (missing.some(({ key }) => key === "description" || key === "destination")) return "form";
  return missing.some(({ key }) => key === "photo") ? "photos" : null;
}

/** A hotel that is switched off: what it needs first, or that it can be switched on. */
function switchedOff(
  status: "draft" | "inactive",
  missing: readonly ReadinessLine[],
  rates: string,
): HotelStanding {
  const title = status === "draft" ? "Clients can’t see it yet" : "Clients don’t see it any more";
  if (missing.length > 0) {
    return { title, text: "Before you switch it on, it needs:", missing, next: placeOf(missing) };
  }
  const text = ["Everything’s filled in. Switch it on under Who sees it.", rates]
    .filter(Boolean)
    .join(" ");
  return { title, text, missing, next: "form" };
}

/**
 * What the ivory card of a hotel's page says, the most pressing first: switched off, something missing, rates that
 * are old or were never checked, or everything in place.
 *
 * @example
 * hotelStanding({ hotel, photos, rates }, new Date()).title; // "Everything’s filled in"
 */
export function hotelStanding({ hotel, photos, rates }: StandingFacts, now: Date): HotelStanding {
  const missing = clientReadiness({
    description: hotel.descriptionClient,
    isDestinationActive: hotel.destination.status === "active",
    hasRoomOrVenue: hotel.rooms.length + hotel.venues.length > 0,
    photos: photos ?? [],
  }).filter((line) => !line.isDone && (line.key !== "photo" || photos !== undefined));
  const age = ratesLine(rates, now);
  if (hotel.status !== "active") return switchedOff(hotel.status, missing, age);
  if (missing.length > 0) {
    return {
      title: "Still to add",
      text: "Clients see this hotel now, and it needs:",
      missing,
      next: placeOf(missing),
    };
  }
  if (rates === null || rates?.status === "stale") {
    return {
      title: rates === null ? "Its rates aren’t checked yet" : "Its rates are old",
      text:
        rates === null
          ? "Clients see this hotel now, and no price until its rates are checked."
          : `${age} Check them with the hotel, then mark them as checked.`,
      missing,
      next: "rates",
    };
  }
  return {
    title: "Everything’s filled in",
    text: ["Clients see this hotel now.", age].filter(Boolean).join(" "),
    missing,
    next: null,
  };
}
