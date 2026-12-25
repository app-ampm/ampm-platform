import type { ReactNode } from "react";

import {
  useHotelInfoRequestsToReview,
  useStaffAccess,
  useStaffDashboard,
  useStaffDestinations,
  useStaffHotels,
  useVerificationQueue,
  type CursorListResult,
} from "@ampm/api-client";
import type { HotelStaffFreshness, HotelStaffView, StaffDashboard } from "@ampm/core";
import { Button, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { HotelsCheckFirst, HotelsPhoneList } from "./hotels-phone-list";
import { HotelsBody } from "./hotels-list-body";
import { hotelsNote, hotelsTitle, oldestRates } from "./hotels-list.format";
import { HotelsSheets, useHotelsSheets } from "./hotels-sheets";
import { hotelSearch, HotelsPhoneFilters, HotelsTools } from "./hotels-tools";
import { useCatalogueFilters, type CatalogueFilterControls } from "./use-catalogue-filters";
import { useHotelPages, type HotelPages } from "./use-hotel-pages";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

type HotelCounts = StaffDashboard["hotels"] | undefined;

interface TopProps {
  readonly filters: CatalogueFilterControls;
  readonly counts: HotelCounts;
  readonly pages: HotelPages;
  readonly onMore: () => void;
}

/** What there is to do beside adding one hotel. */
function MoreButton({ onMore, isWide }: Pick<TopProps, "onMore"> & { readonly isWide: boolean }) {
  return (
    <Button
      variant="night"
      size={isWide ? "md" : "sm"}
      icon="more"
      accessibilityLabel="More for hotels"
      onPress={onMore}
      testID="hotels-more"
    />
  );
}

function ImportButton() {
  const link = usePageLink();
  return (
    <Button variant="secondary" {...link("/hotels-admin/import")} testID="hotel-import-link">
      Import
    </Button>
  );
}

function HotelsTop({ filters, counts, pages, onMore }: TopProps) {
  const isWide = useLayoutAt("md");
  const destinations = useStaffDestinations().data;
  const { canRead } = useInfoRequestPermissions();
  const { canAddHotel, canImport } = useHotelRecordPermissions();
  const toReview = useHotelInfoRequestsToReview({ enabled: canRead }).data;
  return (
    <Stack gap={4}>
      <TeamListHeader
        title={hotelsTitle(destinations)}
        subtitle={hotelsNote(destinations, counts, toReview)}
        search={hotelSearch(filters)}
        add={
          canAddHotel ? { label: "Add hotel", press: pages.create, testID: "hotel-new" } : undefined
        }
        actions={
          <>
            <MoreButton onMore={onMore} isWide={isWide} />
            {isWide && canImport ? <ImportButton /> : null}
          </>
        }
      />
      {isWide ? null : <HotelsPhoneFilters filters={filters} oldRates={counts?.staleRates} />}
    </Stack>
  );
}

interface BodyProps {
  readonly filters: CatalogueFilterControls;
  readonly hotels: CursorListResult<HotelStaffView>;
  readonly pages: HotelPages;
}

/** A phone's list: whose rates are the oldest, for whoever reads the checks, then every hotel by name. */
function PhoneBody({ filters, hotels, pages }: BodyProps) {
  const canReadChecks = useStaffAccess().can("hotels.verifications.read");
  const isAsking = canReadChecks && !filters.filtered;
  const queue = useVerificationQueue({ fieldGroup: "rates" }, { enabled: isAsking });
  const oldest = isAsking ? oldestRates(queue.items) : [];
  // They come first, so the list waits to know them rather than jump down under a finger.
  const isWaiting = isAsking && queue.isPending;
  return (
    <Stack gap={5}>
      {oldest.length > 0 && !hotels.isPending ? (
        <HotelsCheckFirst oldest={oldest} linkTo={pages.linkTo} />
      ) : null}
      <HotelsBody
        hotels={isWaiting ? { ...hotels, isPending: true } : hotels}
        linkTo={({ id }) => pages.linkTo(id)}
        freshness={filters.freshness}
        filtered={filters.filtered}
        onClear={filters.clear}
        renderList={(list) => (
          <HotelsPhoneList {...list} title={oldest.length > 0 ? "All hotels" : undefined} />
        )}
      />
    </Stack>
  );
}

export interface HotelsPageProps {
  readonly tabBar?: ReactNode;
  readonly freshness: HotelStaffFreshness | null;
}

/**
 * The hotels in the team's new look (D-362), by name: at a desk one row of tools over a table, on a phone the hotels
 * whose rates are the oldest, then every hotel. The area's other pages are in the menu, so More holds only what there is
 * to do.
 *
 *   <HotelsPage tabBar={<AppTabBar />} freshness={null} />
 */
export function HotelsPage({ tabBar, freshness }: HotelsPageProps) {
  const isWide = useLayoutAt("md");
  const pages = useHotelPages();
  const filters = useCatalogueFilters(freshness);
  const hotels = useStaffHotels(filters.query);
  const counts = useStaffDashboard().data?.hotels;
  const sheets = useHotelsSheets();
  const onMore = sheets.show("more");
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<HotelsTop filters={filters} counts={counts} pages={pages} onMore={onMore} />}
    >
      {isWide ? (
        <Stack gap={5}>
          <HotelsTools filters={filters} oldRates={counts?.staleRates} />
          <HotelsBody
            hotels={hotels}
            linkTo={({ id }) => pages.linkTo(id)}
            freshness={filters.freshness}
            filtered={filters.filtered}
            onClear={filters.clear}
          />
        </Stack>
      ) : (
        <PhoneBody filters={filters} hotels={hotels} pages={pages} />
      )}
      <HotelsSheets state={sheets} hotels={hotels.items} />
    </Screen>
  );
}
