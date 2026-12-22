import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { useStaffAccess, useStaffDashboard, useStaffHotels } from "@ampm/api-client";
import type { HotelStaffFreshness, HotelStaffView } from "@ampm/core";
import { Screen, Stack, type PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { InviteHotelSheet } from "../hotel-info-requests/invite-hotel-sheet";
import { RequestUpdatesSheet } from "../hotel-info-requests/request-updates-sheet";
import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { DemoHotelsSheet } from "./demo-hotels-sheet";
import { HotelCatalogueFilterRow } from "./hotel-catalogue-filter-row";
import { HotelsHeader } from "./hotels-header";
import { HotelsBody } from "./hotels-list-body";
import { HotelsMoreSheet } from "./hotels-more-sheet";
import { OldRatesBanner } from "./old-rates-banner";
import { useCatalogueFilters } from "./use-catalogue-filters";
import { useDestinationPermissions } from "./use-destination-permissions";

/** The sheets of the hotels page; one is open at a time. */
type OpenSheet = "invite" | "updates" | "demo" | "more";

/**
 * The page's sheets: which one is open, and the ways out of it: to Destinations when there is none to file
 * a hotel under yet, and from a hotel already in the catalogue to its page.
 */
function useHotelsSheets() {
  const router = useRouter();
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const { canCreate: canAddDestination } = useDestinationPermissions();
  const { canCreate: canInvite } = useInfoRequestPermissions();
  const close = (): void => setSheet(null);
  const addDestination = (): void => {
    close();
    router.push("/hotels-admin/destinations");
  };
  return {
    sheet,
    show: (next: OpenSheet) => (): void => setSheet(next),
    close,
    canInvite,
    onAddDestination: canAddDestination ? addDestination : undefined,
    openDetails: (hotelId: string): void =>
      router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } }),
  };
}

type HotelsSheetsState = ReturnType<typeof useHotelsSheets>;

function HotelsSheets({
  state,
  hotels,
}: {
  readonly state: HotelsSheetsState;
  /** The loaded hotels, which "Ask hotels for updates" offers. */
  readonly hotels: readonly HotelStaffView[];
}) {
  const { sheet, show, close, canInvite, onAddDestination } = state;
  const canEditProfiles = useStaffAccess().can("hotels.hotel_profiles_client_fields.update");
  return (
    <>
      <HotelsMoreSheet
        open={sheet === "more"}
        onClose={close}
        onDemoHotels={show("demo")}
        onInvite={canInvite ? show("invite") : undefined}
        onRequestUpdates={canInvite ? show("updates") : undefined}
      />
      <InviteHotelSheet
        open={sheet === "invite"}
        onClose={close}
        onOpenHotel={state.openDetails}
        onAddDestination={onAddDestination}
      />
      <RequestUpdatesSheet open={sheet === "updates"} hotels={hotels} onClose={close} />
      <DemoHotelsSheet open={sheet === "demo"} canEdit={canEditProfiles} onClose={close} />
    </>
  );
}

/** The pages this one leads to: a hotel's own, and the one a hotel is added on. */
function useHotelPages() {
  const router = useRouter();
  const link = usePageLink();
  return {
    linkTo: (hotel: HotelStaffView): PageLink =>
      link({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId: hotel.id } }),
    // One form at a time: in a browser, one left half filled under other pages comes back with its words.
    create: {
      href: "/hotels-admin/new",
      onPress: () => router.navigate("/hotels-admin/new", { dangerouslySingular: true }),
    } satisfies PageLink,
  };
}

export interface HotelsListScreenProps {
  readonly tabBar?: ReactNode;
  /** The `freshness` search param (TW-21; the dashboard's card opens `stale`), or null for none. */
  readonly freshness?: HotelStaffFreshness | null;
}

/**
 * The hotels page (Admin-Hotels, TW-21): how many hotels there are, a search, the band for old rates, the
 * filters, and the hotels 50 a page, name-ordered. Add hotel opens the hotel form; Import and More
 * lead to the rest: hotel forms, updates, the demo set and the area's other pages. A row opens the hotel.
 * The Hotel team's and the Super Admin's page, gated on the server.
 *
 *   <HotelsListScreen tabBar={<AppTabBar />} />
 */
export function HotelsListScreen({ tabBar, freshness = null }: HotelsListScreenProps) {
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
          linkTo={pages.linkTo}
          freshness={filters.freshness}
          filtered={filters.filtered}
          onClear={filters.clear}
        />
      </Stack>
      <HotelsSheets state={sheets} hotels={hotels.items} />
    </Screen>
  );
}
