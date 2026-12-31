import type { ReactNode } from "react";

import {
  useHotelInfoRequestsToReview,
  useStaffAccess,
  useStaffDashboard,
  useStaffDestinations,
  useStaffHotels,
  useVerificationQueue,
} from "@ampm/api-client";
import type { HotelStaffFreshness, StaffDashboard } from "@ampm/core";
import { Button, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { HotelsBody } from "./hotels-list-body";
import { hotelsNote, oldRatesOf, type OldRates } from "./hotels-list.format";
import { HotelsSheets, useHotelsSheets } from "./hotels-sheets";
import { hotelSearch, HotelsTools } from "./hotels-tools";
import { useCatalogueFilters, type CatalogueFilterControls } from "./use-catalogue-filters";
import { useHotelPages, type HotelPages } from "./use-hotel-pages";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

interface TopProps {
  readonly filters: CatalogueFilterControls;
  readonly counts: StaffDashboard["hotels"] | undefined;
  readonly pages: HotelPages;
  readonly onMore: () => void;
}

/** What there is to do beside adding one hotel: a spreadsheet at once, and the rest under More. */
function OtherActions({ onMore }: Pick<TopProps, "onMore">) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const { canImport } = useHotelRecordPermissions();
  return (
    <>
      <Button
        variant="night"
        size={isWide ? "md" : "sm"}
        icon="more"
        accessibilityLabel="More for hotels"
        onPress={onMore}
        testID="hotels-more"
      />
      {isWide && canImport ? (
        <Button variant="secondary" {...link("/hotels-admin/import")} testID="hotel-import-link">
          Import
        </Button>
      ) : null}
    </>
  );
}

function HotelsTop({ filters, counts, pages, onMore }: TopProps) {
  const destinations = useStaffDestinations().data;
  const { canRead } = useInfoRequestPermissions();
  const { canAddHotel } = useHotelRecordPermissions();
  const toReview = useHotelInfoRequestsToReview({ enabled: canRead }).data;
  return (
    <TeamListHeader
      title="Hotels"
      subtitle={hotelsNote(destinations, counts, toReview)}
      search={hotelSearch(filters)}
      add={
        canAddHotel ? { label: "Add a hotel", press: pages.create, testID: "hotel-new" } : undefined
      }
      actions={<OtherActions onMore={onMore} />}
    />
  );
}

/** Whose rates are old and since when, for a reader of the checks; the list itself knows only the last check. */
function useOldRates(freshness: HotelStaffFreshness | null): OldRates {
  const canReadChecks = useStaffAccess().can("hotels.verifications.read");
  const queue = useVerificationQueue({ fieldGroup: "rates" }, { enabled: canReadChecks });
  return oldRatesOf({
    items: queue.items,
    isWhole: canReadChecks && !queue.isPending && !queue.isError && !queue.hasMore,
    isAllOld: freshness === "stale",
  });
}

export interface HotelsPageProps {
  readonly tabBar?: ReactNode;
  readonly freshness: HotelStaffFreshness | null;
}

/**
 * The hotels, by name (AHotelsTeam): the search, how well each is kept as chips, then a table that says at each hotel
 * when it was last checked, with old rates in gold. The area's other pages are in the menu, so More holds only what
 * there is to do.
 *
 *   <HotelsPage tabBar={<AppTabBar />} freshness={null} />
 */
export function HotelsPage({ tabBar, freshness }: HotelsPageProps) {
  const isWide = useLayoutAt("md");
  const pages = useHotelPages();
  const filters = useCatalogueFilters(freshness);
  const hotels = useStaffHotels(filters.query);
  const counts = useStaffDashboard().data?.hotels;
  const oldRates = useOldRates(filters.freshness);
  const sheets = useHotelsSheets();
  const onMore = sheets.show("more");
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<HotelsTop filters={filters} counts={counts} pages={pages} onMore={onMore} />}
    >
      <Stack gap={5}>
        <HotelsTools filters={filters} oldRates={counts?.staleRates} hasSearch={isWide} />
        <HotelsBody
          hotels={hotels}
          oldRates={oldRates}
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
