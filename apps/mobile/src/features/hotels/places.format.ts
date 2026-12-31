import { countWord, type DestinationBrowseItem, type HotelDestinationView } from "@ampm/core";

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

/** Under the title: "48 hotels, in six places"; undefined until they are known. */
export function placesLine(
  items: readonly DestinationBrowseItem[] | undefined,
): string | undefined {
  if (!items || items.length === 0) return undefined;
  const hotels = items.reduce((total, { hotelCount }) => total + hotelCount, 0);
  const places = items.length === 1 ? "one place" : `${countWord(items.length)} places`;
  return `${hotelCountLabel(hotels, false)}, in ${places}`;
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
