import type { CursorListResult } from "@ampm/api-client";
import type { HotelStaffView } from "@ampm/core";
import { Card, DataTable, EmptyState, LoadMore, QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { hotelRowSummary } from "./hotels-admin.format";
import { useHotelColumns } from "./hotels-table.columns";
import { StaleRatesFilter } from "./stale-rates-filter";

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

/**
 * The catalogue's body: its loading rows, error, empty state (none yet, or none with stale rates under
 * that filter), or the table with its next-page footer.
 */
function HotelsState({ hotels, onOpen, staleOnly }: BodyProps & { readonly staleOnly: boolean }) {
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
  if (hotels.items.length === 0 && staleOnly) {
    return (
      <EmptyState
        icon="map"
        title="No stale rates"
        description="Every active hotel's rate cards are within their verification age."
      />
    );
  }
  if (hotels.items.length === 0) {
    return (
      <EmptyState
        icon="map"
        title="No hotels yet"
        description="Hotels appear here once they are added to the catalogue."
      />
    );
  }
  return <HotelsLoaded hotels={hotels} onOpen={onOpen} />;
}

/** The stale-rates chip while that filter is on (D-233), then the catalogue's state. */
export function HotelsBody(props: BodyProps & { readonly staleOnly: boolean }) {
  return (
    <Stack gap={4}>
      <StaleRatesFilter on={props.staleOnly} />
      <HotelsState {...props} />
    </Stack>
  );
}
