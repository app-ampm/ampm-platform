import { useStaffDestinations, type CursorListResult } from "@ampm/api-client";
import type { HotelStaffFreshness, HotelStaffView } from "@ampm/core";
import { EmptyState, LoadMore, QueryErrorState, Stack, type PageLink } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import type { OldRates } from "./hotels-list.format";
import { HotelsTable } from "./hotels-table";
import { TableLoading } from "./table-card";

export interface HotelsBodyProps {
  readonly hotels: CursorListResult<HotelStaffView>;
  readonly linkTo: (hotel: HotelStaffView) => PageLink;
  readonly freshness: HotelStaffFreshness | null;
  /** Any filter set, the freshness and the search included. */
  readonly filtered: boolean;
  readonly onClear: () => void;
  /** How each hotel's rates stand; nothing is said of them without it. */
  readonly oldRates?: OldRates | undefined;
}

/** The loaded hotels with their places' names and, while more wait, the next-page button. */
function HotelsLoaded({
  hotels,
  linkTo,
  oldRates = () => ({ kind: "unknown" }),
}: Pick<HotelsBodyProps, "hotels" | "linkTo" | "oldRates">) {
  const destinations = useStaffDestinations();
  const names = new Map(destinations.data?.map(({ id, name }) => [id, name]));
  const rows = hotels.items.map((hotel) => ({
    hotel,
    place: names.get(hotel.destinationId) ?? null,
    // Only a hotel in use is checked, so nothing is said of the rates of the others.
    rates: hotel.status === "active" ? oldRates(hotel.id) : ({ kind: "unknown" } as const),
  }));
  return (
    <Stack gap={4.5}>
      <HotelsTable rows={rows} linkTo={linkTo} />
      <LoadMore
        hasMore={hotels.hasMore}
        loading={hotels.isLoadingMore}
        failed={hotels.loadMoreError}
        onLoadMore={hotels.loadMore}
        testID="hotels-load-more"
      />
    </Stack>
  );
}

/** Nothing to list: none with old rates, none matching the filters, or none yet. */
function HotelsEmpty({
  freshness,
  filtered,
  onClear,
}: Pick<HotelsBodyProps, "freshness" | "filtered" | "onClear">) {
  if (freshness === "stale") {
    return (
      <EmptyState
        icon="check-circle"
        title="No old rates"
        description="Every active hotel’s rates were checked recently enough."
      />
    );
  }
  if (filtered) {
    return (
      <EmptyState
        reason="noMatch"
        title="No hotels match"
        description="Change the search, or clear the filters."
        action={{ label: "Clear filters", onPress: onClear }}
        testID="hotels-none-match"
      />
    );
  }
  return (
    <EmptyState
      title="No hotels yet"
      description="Add the first one, or bring a list in from a spreadsheet."
    />
  );
}

/**
 * The hotels page under its filters: the rows loading, a failed load, nothing to list, or the table with
 * its next page (50 a page).
 */
export function HotelsBody({ hotels, linkTo, oldRates, ...filters }: HotelsBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (hotels.isPending) return <TableLoading testID="hotels-loading" />;
  if (hotels.isError) {
    return (
      <QueryErrorState
        error={hotels.error}
        onRetry={hotels.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view the hotels",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (hotels.items.length === 0) return <HotelsEmpty {...filters} />;
  return <HotelsLoaded hotels={hotels} linkTo={linkTo} oldRates={oldRates} />;
}
