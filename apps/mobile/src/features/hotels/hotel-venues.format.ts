import {
  capitalised,
  figureText,
  mostVenueGuests,
  venueLayoutsText,
  type HotelVenueClientView,
} from "@ampm/core";
import type { ScaledVenue } from "@ampm/ui";

import { publishedArea } from "./hotel-detail.format";
import { facilitiesLine, venueTypeLabel } from "./hotels.format";

/*
 * A hotel's venues as its page draws and words them (AHotel's "The venues, to scale"). No fetching, no rules.
 */

/** A venue the hotel gave a length and a width for, ready to draw beside the others. */
export interface DrawableVenue extends ScaledVenue {
  readonly venue: HotelVenueClientView;
}

export interface HotelVenueViews {
  readonly drawn: readonly DrawableVenue[];
  /** Those without a length or a width: their name and their numbers, and no drawing. */
  readonly undrawn: readonly HotelVenueClientView[];
}

export function venueViews(venues: readonly HotelVenueClientView[]): HotelVenueViews {
  const drawn: DrawableVenue[] = [];
  const undrawn: HotelVenueClientView[] = [];
  for (const venue of venues) {
    const { id, lengthM, widthM, setting, capacityBanquet } = venue;
    if (lengthM === null || widthM === null) {
      undrawn.push(venue);
      continue;
    }
    drawn.push({
      id,
      lengthM,
      widthM,
      isOpenAir: setting !== "indoor",
      tables: capacityBanquet === null ? null : Math.round(capacityBanquet / 10),
      venue,
    });
  }
  return { drawn, undrawn };
}

const SETTING: Readonly<Record<HotelVenueClientView["setting"], string>> = {
  indoor: "indoor",
  outdoor: "outdoor",
  semi_open: "semi-open",
};

/** "Outdoor lawn, 45 × 28 m", or its floor area where the hotel gave that alone. */
export function venuePlaceLine(venue: HotelVenueClientView): string {
  const { lengthM, widthM } = venue;
  const kind = `${SETTING[venue.setting]} ${venueTypeLabel(venue.venueType).toLowerCase()}`;
  const size =
    lengthM !== null && widthM !== null
      ? `${figureText(lengthM)} × ${figureText(widthM)} m`
      : publishedArea(venue.areaSqm, venue.areaSqft);
  return capitalised([kind, size].filter(Boolean).join(", "));
}

/** "350 seated, 500 standing", or its rows of chairs where it gave no other number; "" when it has not said. */
export function venueNumbersLine(venue: HotelVenueClientView): string {
  const { capacityBanquet, capacityReception, capacityTheatre } = venue;
  const numbers = [
    capacityBanquet === null ? null : `${figureText(capacityBanquet)} seated`,
    capacityReception === null ? null : `${figureText(capacityReception)} standing`,
  ].filter(Boolean);
  if (numbers.length > 0) return numbers.join(", ");
  return capacityTheatre === null ? "" : `${figureText(capacityTheatre)} seated in rows`;
}

export interface VenueFit {
  readonly text: string;
  readonly isTooSmall: boolean;
}

/**
 * Whether everyone fits in this one venue: "Seats all 260", "Holds 260 standing", "Too small for 260". Null while nobody
 * has said how many are coming, or the hotel how many it takes.
 */
export function venueFit(venue: HotelVenueClientView, guests: number | null): VenueFit | null {
  const holds = mostVenueGuests(venue);
  if (guests === null || holds === null) return null;
  const count = figureText(guests);
  if ((venue.capacityBanquet ?? 0) >= guests)
    return { text: `Seats all ${count}`, isTooSmall: false };
  if (holds >= guests) return { text: `Holds ${count} standing`, isTooSmall: false };
  return { text: `Too small for ${count}`, isTooSmall: true };
}

/** Everything else the hotel said about a venue, a line each. */
export function venueMoreLines(venue: HotelVenueClientView): string[] {
  const { ceilingHeightM, capacityTheatre } = venue;
  const area = publishedArea(venue.areaSqm, venue.areaSqft);
  const isArea = venue.lengthM !== null && venue.widthM !== null && area !== null;
  const prefunction = publishedArea(venue.prefunctionAreaSqm, venue.prefunctionAreaSqft);
  const layouts = venueLayoutsText(venue.otherLayouts ?? []);
  const hasRows = capacityTheatre !== null && mostVenueGuests(venue) !== null;
  return [
    venue.description,
    isArea ? `Floor area ${area}` : null,
    ceilingHeightM === null ? null : `${figureText(ceilingHeightM)} m ceiling`,
    hasRows ? `${figureText(capacityTheatre)} seated in rows` : null,
    layouts.length > 0 ? `Also seats: ${layouts.join(", ")}` : null,
    prefunction ? `Pre-function area ${prefunction}` : null,
    venue.capacityNotes,
    facilitiesLine(venue.facilities),
  ].filter((line): line is string => Boolean(line));
}

/** Under the title: what the drawings are, and for how many. */
export function venuesLead(isDrawn: boolean, guests: number | null): string {
  if (!isDrawn) return "The hotel hasn’t given us their sizes, so they aren’t drawn here.";
  const tables = guests === null ? "tables of ten" : `tables for your ${figureText(guests)} guests`;
  return `Each one drawn at the same scale, with ${tables}.`;
}
