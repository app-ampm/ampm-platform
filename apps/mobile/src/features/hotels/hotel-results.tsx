import { type useHotels } from "@ampm/api-client";
import type { HotelView } from "@ampm/core";
import { EmptyState, Grid, LoadMore, QueryErrorState, Stack, Text, type PageLink } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { SaveHeartButton } from "./hotel-actions";
import { HotelCard } from "./hotel-card";
import { HOTEL_CARD_COLUMNS, HotelCardsLoading } from "./hotel-cards-loading";
import {
  CompareBar,
  HotelCompareCheckbox,
  type HotelCompareSelection,
} from "./hotel-compare-select";
import { DISCOVERY_SIGN_IN, destinationLabel } from "./hotels.format";
import { usePlanNeeded } from "./use-plan-needed";

export interface HotelResultsProps {
  readonly hotels: ReturnType<typeof useHotels>;
  readonly linkTo: (hotelId: string) => PageLink;
  /** How many guests are coming, so each card says whether they fit. */
  readonly guests: number | null;
  /** Whether the account keeps saved hotels; the heart shows only then (the server still decides). */
  readonly canSave: boolean;
  /** The picks for the side-by-side; left out where hotels are only looked at. */
  readonly compare?: HotelCompareSelection | undefined;
  /** With filters on, the empty state offers to clear them, not just "try another search". */
  readonly filtersActive?: boolean | undefined;
  readonly onClearFilters?: (() => void) | undefined;
}

/**
 * The results in every state: loading, offline, signed out, refused (the server's 404 when the account
 * no longer holds hotel discovery), failed, nothing found, or the cards.
 */
export function HotelResults(props: HotelResultsProps) {
  const { hotels } = props;
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded();
  if (hotels.isPending) return <HotelCardsLoading testID="hotels-loading" />;
  if (hotels.isError)
    return (
      <QueryErrorState
        error={hotels.error}
        onRetry={() => void hotels.refetch()}
        onSignIn={goToSignIn}
        signIn={DISCOVERY_SIGN_IN}
        notFound={planNeeded}
      />
    );
  if (hotels.items.length === 0) return <NothingFound {...props} />;
  return <HotelResultList {...props} />;
}

function NothingFound({
  filtersActive,
  onClearFilters,
}: Pick<HotelResultsProps, "filtersActive" | "onClearFilters">) {
  if (!filtersActive || !onClearFilters)
    return (
      <EmptyState
        reason="noMatch"
        title="No hotels found"
        description="Try a different search."
        announce
      />
    );
  return (
    <EmptyState
      reason="noMatch"
      title="No hotels match these filters"
      description="Try widening or clearing your filters."
      action={{ label: "Clear filters", variant: "secondary", onPress: onClearFilters }}
      announce
    />
  );
}

/** Compare saves before it opens, so comparing adds the picks to the saved hotels: say so plainly. */
function CompareNote() {
  return <Text tone="muted">Hotels you compare are added to your saved hotels.</Text>;
}

/**
 * The found hotels as cards, or as picks while comparing (2 to 4 open side by side, B12b), with "Load
 * more" under them for the next page (B10).
 */
function HotelResultList({ hotels, linkTo, guests, canSave, compare }: HotelResultsProps) {
  const picks = compare?.comparing ? compare : null;
  return (
    <Stack gap={3.5}>
      {picks ? <CompareNote /> : null}
      <Grid columns={HOTEL_CARD_COLUMNS} gap={3.5} testID="hotels-grid">
        {hotels.items.map((hotel) =>
          picks ? (
            <ComparePick key={hotel.id} hotel={hotel} compare={picks} />
          ) : (
            <HotelCard
              key={hotel.id}
              hotel={hotel}
              guests={guests}
              {...linkTo(hotel.id)}
              action={canSave ? <SaveHeartButton hotel={hotel} namedLabel /> : null}
            />
          ),
        )}
      </Grid>
      <LoadMore
        hasMore={hotels.hasMore}
        loading={hotels.isLoadingMore}
        failed={hotels.loadMoreError}
        onLoadMore={hotels.loadMore}
        testID="hotels-load-more"
      />
      {picks ? (
        <CompareBar count={picks.selected.length} opening={picks.opening} onCompare={picks.open} />
      ) : null}
    </Stack>
  );
}

interface ComparePickProps {
  readonly hotel: HotelView;
  readonly compare: HotelCompareSelection;
}

function ComparePick({ hotel, compare }: ComparePickProps) {
  return (
    <HotelCompareCheckbox
      hotelId={hotel.id}
      name={hotel.name}
      destinationText={destinationLabel(hotel.destination)}
      selected={compare.selected}
      onToggle={compare.toggle}
    />
  );
}
