import type { ReactNode } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { HotelStaffFreshness, HotelStaffView } from "@ampm/core";
import { Card, DataTable, EmptyState, LoadMore, QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { hotelRowSummary } from "./hotels-admin.format";
import { useHotelColumns } from "./hotels-table.columns";

type Hotels = CursorListResult<HotelStaffView>;

function HotelsLoading() {
  return (
    <Stack gap={2} testID="hotels-loading">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </Stack>
  );
}

interface TableProps {
  readonly hotels: readonly HotelStaffView[];
  readonly onOpen: (hotel: HotelStaffView) => void;
}

/** The catalogue as a table in a glass panel: T4's columns from 1024, today's three below it. */
function HotelsTable({ hotels, onOpen }: TableProps) {
  const columns = useHotelColumns();
  return (
    // T4's table sits 26 in from its panel's sides on a desktop.
    <Card padding="sm" className="lg:px-6" testID="hotels-table">
      <DataTable
        columns={columns}
        rows={hotels}
        keyExtractor={(hotel) => hotel.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={hotelRowSummary}
      />
    </Card>
  );
}

interface BodyProps {
  readonly hotels: Hotels;
  readonly onOpen: (hotel: HotelStaffView) => void;
}

/** The loaded hotels and, while more wait, the next-page footer (50 a page). */
function HotelsLoaded({ hotels, onOpen }: BodyProps) {
  return (
    <Stack gap={4}>
      <HotelsTable hotels={hotels.items} onOpen={onOpen} />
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

/** The catalogue's filters as they stand, for its empty state. */
interface FilterState {
  readonly freshness: HotelStaffFreshness | null;
  /** Any filter set, the freshness included. */
  readonly filtered: boolean;
  readonly onClear: () => void;
}

/** Nothing to list: none with stale rates, none matching the filters, or none yet. */
function HotelsEmpty({ freshness, filtered, onClear }: FilterState) {
  if (freshness === "stale") {
    return (
      <EmptyState
        icon="map"
        title="No stale rates"
        description="Every active hotel's rate cards are within their verification age."
      />
    );
  }
  if (filtered) {
    return (
      <EmptyState
        icon="map"
        title="No hotels match"
        description="Change or clear the filters to see more of the catalogue."
        action={{ label: "Clear filters", onPress: onClear }}
        testID="hotels-none-match"
      />
    );
  }
  return (
    <EmptyState
      icon="map"
      title="No hotels yet"
      description="Hotels appear here once they are added to the catalogue."
    />
  );
}

/** The catalogue's body: its loading rows, error, empty state, or the table with its next page. */
function HotelsState({ hotels, onOpen, ...filters }: BodyProps & FilterState) {
  const goToSignIn = useGoToSignIn();
  if (hotels.isPending) return <HotelsLoading />;
  if (hotels.isError) {
    return (
      <QueryErrorState
        error={hotels.error}
        onRetry={hotels.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view the hotel catalogue",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (hotels.items.length === 0) return <HotelsEmpty {...filters} />;
  return <HotelsLoaded hotels={hotels} onOpen={onOpen} />;
}

/** The filter row (TW-21), then the catalogue's state. */
export function HotelsBody({
  filterRow,
  ...props
}: BodyProps & FilterState & { readonly filterRow: ReactNode }) {
  return (
    <Stack gap={4}>
      {filterRow}
      <HotelsState {...props} />
    </Stack>
  );
}
