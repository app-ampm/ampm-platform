import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useHotelInfoRequestsToReview,
  useStaffAccess,
  useStaffHotels,
  type CursorListResult,
  type HotelInfoRequestsToReview,
} from "@ampm/api-client";
import type { HotelStaffFreshness, HotelStaffView } from "@ampm/core";
import { Button, Screen, ScreenHeader } from "@ampm/ui";

import { InviteHotelSheet } from "../hotel-info-requests/invite-hotel-sheet";
import { RequestUpdatesSheet } from "../hotel-info-requests/request-updates-sheet";
import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { DemoHotelsButton } from "./demo-hotels-button";
import { HotelCatalogueFilterRow } from "./hotel-catalogue-filter-row";
import { HotelProfileEditSheet } from "./hotel-profile-edit-sheet";
import { HotelsBody } from "./hotels-list-body";
import { useCatalogueFilters, type CatalogueFilterControls } from "./use-catalogue-filters";
import { useClientInterestPermissions } from "./use-client-interest-permissions";
import { useDestinationPermissions } from "./use-destination-permissions";

type Hotels = CursorListResult<HotelStaffView>;

/** "Hotels · 12", with a "+" while more pages wait beyond the loaded ones. */
function hotelsEyebrow(hotels: Hotels): string {
  if (hotels.isPending || hotels.isError) return "Hotels";
  return `Hotels · ${hotels.items.length}${hotels.hasMore ? "+" : ""}`;
}

/** The way to every client's saved hotels, for a role that may read them (glass, before the rest). */
function SavedByClientsLink({ onPress }: { readonly onPress: (() => void) | undefined }) {
  if (!onPress) return null;
  return (
    <Button
      variant="glass"
      size="sm"
      icon="heart"
      onPress={onPress}
      testID="hotels-saved-by-clients-link"
    >
      Saved by clients
    </Button>
  );
}

/** "Requests · 3 to review": submitted and in review, tests left out; "+" past a page of either. */
export function requestsLabel(toReview: HotelInfoRequestsToReview | undefined): string {
  if (!toReview) return "Requests";
  return `Requests · ${toReview.count}${toReview.isCapped ? "+" : ""} to review`;
}

/** The way to TW-99, with the count waiting for review, for a reader of requests (glass). */
function RequestsLink({ onPress }: { readonly onPress: (() => void) | undefined }) {
  const toReview = useHotelInfoRequestsToReview({ enabled: onPress !== undefined });
  if (!onPress) return null;
  return (
    <Button variant="glass" size="sm" icon="inbox" onPress={onPress} testID="hotel-requests-link">
      {requestsLabel(toReview.data)}
    </Button>
  );
}

/** The way to TW-24, what needs re-checking, for a role that records verifications (glass). */
function VerificationQueueLink({ onPress }: { readonly onPress: (() => void) | undefined }) {
  if (!onPress) return null;
  return (
    <Button
      variant="glass"
      size="sm"
      icon="check-circle"
      onPress={onPress}
      testID="hotel-verification-queue-link"
    >
      Verification queue
    </Button>
  );
}

interface ActionsProps {
  readonly onOpenQueue: (() => void) | undefined;
  readonly onOpenRequests: (() => void) | undefined;
  readonly onOpenSaved: (() => void) | undefined;
  readonly onOpenDestinations: () => void;
  readonly onImport: () => void;
  readonly onInvite: (() => void) | undefined;
  readonly onRequestUpdates: () => void;
  readonly onCreate: () => void;
}

/**
 * For a role that may create requests: "Request updates" (Slice 14, refresh requests for many hotels at
 * once) on glass, and Invite a new hotel in the secondary outline.
 */
function RequestButtons({
  onInvite,
  onRequestUpdates,
}: {
  readonly onInvite: (() => void) | undefined;
  readonly onRequestUpdates: () => void;
}) {
  if (!onInvite) return null;
  return (
    <>
      <Button
        variant="glass"
        size="sm"
        icon="refresh"
        onPress={onRequestUpdates}
        testID="hotel-request-updates"
      >
        Request updates
      </Button>
      <Button variant="secondary" size="sm" icon="send" onPress={onInvite} testID="hotel-invite">
        Invite a new hotel
      </Button>
    </>
  );
}

/**
 * The page's actions (T4): the information requests with their count to review, then Destinations and
 * Import on glass (with Demo hotels, the demo set, before them), Invite a new hotel in the secondary outline, and the one gold New hotel; before
 * Destinations, for a role that may read clients' saved hotels, the way to every client's saves.
 */
function HotelsActions(props: ActionsProps) {
  return (
    <>
      <RequestsLink onPress={props.onOpenRequests} />
      <VerificationQueueLink onPress={props.onOpenQueue} />
      <SavedByClientsLink onPress={props.onOpenSaved} />
      <DemoHotelsButton />
      <Button
        variant="glass"
        size="sm"
        icon="map-pin"
        onPress={props.onOpenDestinations}
        testID="hotel-destinations-link"
      >
        Destinations
      </Button>
      <Button
        variant="glass"
        size="sm"
        icon="upload"
        onPress={props.onImport}
        testID="hotel-import-link"
      >
        Import
      </Button>
      <RequestButtons onInvite={props.onInvite} onRequestUpdates={props.onRequestUpdates} />
      <Button variant="primary" size="sm" icon="plus" onPress={props.onCreate} testID="hotel-new">
        New hotel
      </Button>
    </>
  );
}

/** The page's header (T4): eyebrow and title, with the actions beside them from 768. */
function HotelsHeader({
  eyebrow,
  onCreate,
  onInvite,
  onRequestUpdates,
}: {
  readonly eyebrow: string;
  readonly onCreate: () => void;
  readonly onInvite: (() => void) | undefined;
  readonly onRequestUpdates: () => void;
}) {
  const router = useRouter();
  const { canReadSavedHotels } = useClientInterestPermissions();
  const { canRead: canReadRequests } = useInfoRequestPermissions();
  const canRecord = useStaffAccess().can("hotels.verifications.create");
  return (
    <ScreenHeader
      eyebrow={eyebrow}
      title="Hotel catalogue"
      actions={
        <HotelsActions
          onOpenQueue={canRecord ? () => router.push("/hotels-admin/verifications") : undefined}
          onOpenRequests={canReadRequests ? () => router.push("/hotels-admin/requests") : undefined}
          onOpenSaved={canReadSavedHotels ? () => router.push("/leads/saved-hotels") : undefined}
          onOpenDestinations={() => router.push("/hotels-admin/destinations")}
          onImport={() => router.push("/hotels-admin/import")}
          onInvite={onInvite}
          onRequestUpdates={onRequestUpdates}
          onCreate={onCreate}
        />
      }
    />
  );
}

/**
 * The New hotel and Invite a new hotel sheets: whether each is open, Invite only for a role that may
 * create requests, the way from either to Destinations when there is none yet (closing it first), and
 * from a duplicate hint to that hotel's record, where its request panel is.
 */
function useCatalogueSheets() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { canCreate: canAddDestination } = useDestinationPermissions();
  const { canCreate: canInvite } = useInfoRequestPermissions();
  const addDestination = (): void => {
    setCreating(false);
    setInviting(false);
    router.push("/hotels-admin/destinations");
  };
  return {
    creating,
    setCreating,
    inviting,
    setInviting,
    refreshing,
    setRefreshing,
    onInvite: canInvite ? () => setInviting(true) : undefined,
    onAddDestination: canAddDestination ? addDestination : undefined,
    openDetails: (hotelId: string): void =>
      router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } }),
  };
}

/** The filter row (TW-21) over the catalogue's state; a row opens its hotel. */
function CatalogueBody({
  hotels,
  filters,
}: {
  readonly hotels: Hotels;
  readonly filters: CatalogueFilterControls;
}) {
  const router = useRouter();
  const onOpen = (hotel: HotelStaffView): void =>
    router.push({ pathname: "/hotels-admin/[hotelId]", params: { hotelId: hotel.id } });
  return (
    <HotelsBody
      hotels={hotels}
      onOpen={onOpen}
      freshness={filters.freshness}
      filtered={filters.filtered}
      onClear={filters.clear}
      filterRow={
        <HotelCatalogueFilterRow
          filters={filters.filters}
          onChange={filters.setFilters}
          freshness={filters.freshness}
          onFreshness={filters.setFreshness}
        />
      }
    />
  );
}

export interface HotelsListScreenProps {
  readonly tabBar?: ReactNode;
  /** The `freshness` search param (TW-21; the dashboard's card opens `stale`), or null for none. */
  readonly freshness?: HotelStaffFreshness | null;
}

/**
 * The staff hotel catalogue (H1.1, T4): the private hotel database. Add a hotel with "New hotel", bulk-load
 * many from a CSV with "Import", ask a hotel the catalogue does not hold yet for its details with "Invite
 * a new hotel" (D-188 §7), ask many for their seasonal updates with "Request updates" (Slice 14), follow the information requests ("Requests · N to review", TW-99), or tap
 * one to manage it (edit its profile, add photos, rate cards). The
 * list loads 50 hotels a page, name-ordered, with "Load more" under the table while more wait; the eyebrow
 * counts the loaded ones ("Hotels · 50+"). From 1024 the table carries T4's verification and visibility
 * columns. "Saved by clients" opens every client's saved hotels, for a role that may read them. Hotel team
 * and Super Admin only, gated server-side.
 *
 *   <HotelsListScreen tabBar={<AppTabBar />} />
 */
export function HotelsListScreen({ tabBar, freshness = null }: HotelsListScreenProps) {
  const filters = useCatalogueFilters(freshness);
  const hotels = useStaffHotels(filters.query);
  const sheets = useCatalogueSheets();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HotelsHeader
          eyebrow={hotelsEyebrow(hotels)}
          onCreate={() => sheets.setCreating(true)}
          onInvite={sheets.onInvite}
          onRequestUpdates={() => sheets.setRefreshing(true)}
        />
      }
    >
      <CatalogueBody hotels={hotels} filters={filters} />
      <HotelProfileEditSheet
        open={sheets.creating}
        hotel={null}
        onClose={() => sheets.setCreating(false)}
        onAddDestination={sheets.onAddDestination}
      />
      <InviteHotelSheet
        open={sheets.inviting}
        onClose={() => sheets.setInviting(false)}
        onOpenHotel={sheets.openDetails}
        onAddDestination={sheets.onAddDestination}
      />
      <RequestUpdatesSheet
        open={sheets.refreshing}
        hotels={hotels.items}
        onClose={() => sheets.setRefreshing(false)}
      />
    </Screen>
  );
}
