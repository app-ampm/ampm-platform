import { useCallback, useState } from "react";
import { useRouter } from "expo-router";

import type { HotelStaffFreshness, HotelStaffListQuery } from "@ampm/core";

import {
  catalogueFilterCount,
  catalogueQuery,
  NO_CATALOGUE_FILTERS,
  type CatalogueFilters,
} from "./hotel-catalogue-filters";

export interface CatalogueFilterControls {
  readonly filters: CatalogueFilters;
  readonly setFilters: (filters: CatalogueFilters) => void;
  /** The words the search settled on; "" clears it. */
  readonly search: (words: string) => void;
  readonly freshness: HotelStaffFreshness | null;
  /** Sets the freshness in the address, so the dashboard's link and back both keep it. */
  readonly setFreshness: (freshness: HotelStaffFreshness | null) => void;
  readonly query: Partial<HotelStaffListQuery>;
  readonly filtered: boolean;
  readonly clear: () => void;
}

/**
 * The catalogue's filters (TW-21): the freshness from the address (`?freshness=`, which the dashboard's
 * card opens); destination, status and the search held by the screen.
 */
export function useCatalogueFilters(
  freshness: HotelStaffFreshness | null,
): CatalogueFilterControls {
  const router = useRouter();
  const [filters, setFilters] = useState<CatalogueFilters>(NO_CATALOGUE_FILTERS);
  // Kept between renders: the search field passes its words on whenever this changes.
  const search = useCallback(
    (words: string) =>
      setFilters((current) => (current.words === words ? current : { ...current, words })),
    [],
  );
  const setFreshness = (next: HotelStaffFreshness | null): void =>
    router.setParams({ freshness: next ?? undefined });
  return {
    filters,
    setFilters,
    search,
    freshness,
    setFreshness,
    query: catalogueQuery(filters, freshness),
    filtered: catalogueFilterCount(filters, freshness) > 0,
    clear: () => {
      // The words stay in the search field, so they keep filtering until they are cleared there.
      setFilters((current) => ({ ...NO_CATALOGUE_FILTERS, words: current.words }));
      setFreshness(null);
    },
  };
}
