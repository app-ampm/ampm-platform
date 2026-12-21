import type { DestinationBrowseItem, HotelDestinationView } from "@ampm/core";

import { hotelCountLabel } from "./hotels.format";

/** A place's facts that AMPM has not written yet: said plainly, with who to ask. */
export const NOT_WRITTEN_YET =
  "AMPM has not written this yet. Ask us in chat and we will tell you.";

type PlacedDestination = Pick<HotelDestinationView, "region" | "state">;

/** The part of the country a place is in, as staff filed it, else its state. */
export function placeRegion({ region, state }: PlacedDestination): string | null {
  return region ?? state;
}

/** Where a place is, under its name: "Mewar, Rajasthan". */
export function placeWhere({ region, state }: PlacedDestination): string {
  return [...new Set([region, state].filter(Boolean))].join(", ");
}

/** "14 places to marry", or the words alone until the number is known. */
export function placesTitle(count: number | undefined): string {
  if (!count) return "Places to marry";
  return count === 1 ? "1 place to marry" : `${count} places to marry`;
}

export interface PlaceRegion {
  readonly name: string;
  readonly count: number;
}

/** The regions the places are in, the fullest first, then by name. */
export function placeRegions(items: readonly DestinationBrowseItem[]): PlaceRegion[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const name = placeRegion(item);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The place's main button: "Show 14 hotels", or that there is none to show yet. */
export function showCountLabel(count: number): string {
  return count === 0 ? "No hotels here yet" : `Show ${hotelCountLabel(count, false)}`;
}
