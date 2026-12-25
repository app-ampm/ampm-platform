import type { ReactNode } from "react";

import { useStaffDashboard, useStaffHotels } from "@ampm/api-client";
import type { HotelStaffFreshness } from "@ampm/core";
import { Screen, Stack } from "@ampm/ui";

import { HotelCatalogueFilterRow } from "./hotel-catalogue-filter-row";
import { HotelsHeader } from "./hotels-header";
import { HotelsBody } from "./hotels-list-body";
import { HotelsSheets, useHotelsSheets } from "./hotels-sheets";
import { OldRatesBanner } from "./old-rates-banner";
import { useCatalogueFilters } from "./use-catalogue-filters";
import { useHotelPages } from "./use-hotel-pages";

export interface HotelsOldPageProps {
  readonly tabBar?: ReactNode;
  /** The `freshness` search param (TW-21; the dashboard's card opens `stale`), or null for none. */
  readonly freshness: HotelStaffFreshness | null;
}

/**
 * The hotels page before the team's new look (Admin-Hotels, TW-21): a search, the band for old rates, the filters, and
 * the hotels 50 a page, name-ordered. Add hotel opens the hotel form; Import and More lead to the rest: hotel forms,
 * updates, the demo set and the area's other pages. It goes with the old menu.
 *
 *   <HotelsOldPage tabBar={<AppTabBar />} freshness={null} />
 */
export function HotelsOldPage({ tabBar, freshness }: HotelsOldPageProps) {
  const pages = useHotelPages();
  const filters = useCatalogueFilters(freshness);
  const hotels = useStaffHotels(filters.query);
  const counts = useStaffDashboard().data?.hotels;
  const sheets = useHotelsSheets();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HotelsHeader
          onSearch={filters.search}
          create={pages.create}
          onMore={sheets.show("more")}
        />
      }
    >
      <Stack gap={5}>
        <OldRatesBanner counts={counts} onShow={() => filters.setFreshness("stale")} />
        <HotelCatalogueFilterRow
          filters={filters.filters}
          onChange={filters.setFilters}
          freshness={filters.freshness}
          onFreshness={filters.setFreshness}
          oldRates={counts?.staleRates}
          onClear={filters.clear}
        />
        <HotelsBody
          hotels={hotels}
          linkTo={({ id }) => pages.linkTo(id)}
          freshness={filters.freshness}
          filtered={filters.filtered}
          onClear={filters.clear}
        />
      </Stack>
      <HotelsSheets state={sheets} hotels={hotels.items} />
    </Screen>
  );
}
