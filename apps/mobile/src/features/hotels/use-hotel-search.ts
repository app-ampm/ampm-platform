import { useState } from "react";

import { useHotels } from "@ampm/api-client";
import type { HotelListQuery } from "@ampm/core";
import { useDebouncedValue } from "@ampm/ui";

import type { HotelFilters } from "./hotels.format";
import { ANY } from "./search.format";

/** What a search asks for: a place, a hotel's name and the filters. */
export interface HotelSearchChoices {
  /** A destination's id, or `ANY`. */
  readonly place: string;
  readonly name: string;
  readonly filters: HotelFilters;
}

/** Where the search starts: the home and a place's page pass theirs on. */
export interface HotelSearchStart {
  readonly destinationId?: string | undefined;
  readonly guests?: number | undefined;
}

/** The choices as `GET /hotels` takes them. */
export function searchQuery({ place, name, filters }: HotelSearchChoices): Partial<HotelListQuery> {
  return {
    q: name.trim() || undefined,
    destinationId: place === ANY ? undefined : place,
    ...filters,
  };
}

/**
 * The search and what it finds. The name field shows every letter while the request waits for a pause, so
 * a typed name is one request; the last results stay up meanwhile.
 */
export function useHotelSearch(start: HotelSearchStart) {
  const [choices, setChoices] = useState<HotelSearchChoices>(() => ({
    place: start.destinationId ?? ANY,
    name: "",
    filters: start.guests ? { minGuestCapacity: start.guests } : {},
  }));
  const name = useDebouncedValue(choices.name);
  const hotels = useHotels(searchQuery({ ...choices, name }));
  const change = (next: Partial<HotelSearchChoices>) =>
    setChoices((current) => ({ ...current, ...next }));
  return { choices, change, hotels };
}

export type HotelSearch = ReturnType<typeof useHotelSearch>;
