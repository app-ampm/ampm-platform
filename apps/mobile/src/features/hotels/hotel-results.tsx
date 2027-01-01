import { type useHotels } from "@ampm/api-client";
import type { HotelView } from "@ampm/core";
import { EmptyState, Grid, LoadMore, QueryErrorState, Stack, Text, type PageLink } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { SaveHeartButton } from "./hotel-actions";
import { HotelCard } from "./hotel-card";
import { HOTEL_CARD_COLUMNS, HOTEL_TILE_COLUMNS, HotelCardsLoading } from "./hotel-cards-loading";
import {
  CompareBar,
  HotelCompareCheckbox,
  type HotelCompareSelection,
} from "./hotel-compare-select";
import { HotelSmallTile } from "./hotel-small-tile";
import { DISCOVERY_SIGN_IN, destinationLabel } from "./hotels.format";
import { moreLabel } from "./search.format";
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
  /** `tiles` on a phone's search, whose first hotel stands over them: the rest, two beside each other. */
  readonly look?: "cards" | "tiles" | undefined;
  /** The place the search is on, for the words over the tiles. */
  readonly place?: string | null | undefined;
}

/**
 * The results in every state: loading, offline, signed out, refused (the server's 404 when the account
 * no longer holds hotel discovery), failed, nothing found, or the cards.
 */
export function HotelResults(props: HotelResultsProps) {
  const { hotels } = props;
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded();
  if (hotels.isPending) return <HotelCardsLoading testID="hotels-loading" look={props.look} />;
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
  return <Text>Hotels you compare are added to your saved hotels.</Text>;
}

/** The hotels as picks for the side by side: 2 to 4 of them (B12b). */
function ComparePicks({ hotels, picks }: ListProps & { readonly picks: HotelCompareSelection }) {
  return (
    <>
      <CompareNote />
      <Grid columns={HOTEL_CARD_COLUMNS} gap={3} testID="hotels-grid">
        {hotels.items.map((hotel) => (
          <ComparePick key={hotel.id} hotel={hotel} compare={picks} />
        ))}
      </Grid>
    </>
  );
}

type ListProps = Pick<HotelResultsProps, "hotels">;
type HotelCardsProps = Pick<HotelResultsProps, "hotels" | "linkTo" | "guests" | "canSave">;

function HotelCards({ hotels, linkTo, guests, canSave }: HotelCardsProps) {
  return (
    <Grid columns={HOTEL_CARD_COLUMNS} gap={5} testID="hotels-grid">
      {hotels.items.map((hotel) => (
        <HotelCard
          key={hotel.id}
          hotel={hotel}
          guests={guests}
          {...linkTo(hotel.id)}
          action={canSave ? <SaveHeartButton hotel={hotel} namedLabel /> : null}
        />
      ))}
    </Grid>
  );
}

/** Everything after the first hotel, which a phone's page opens on. */
function OtherHotels({
  hotels,
  linkTo,
  guests,
  canSave,
  place = null,
}: HotelCardsProps & Pick<HotelResultsProps, "place">) {
  const others = hotels.items.slice(1);
  const label = moreLabel(others.length, hotels.hasMore, place);
  if (!label) return null;
  return (
    <>
      <Text variant="bodySmall">{label}</Text>
      <Grid columns={HOTEL_TILE_COLUMNS} gap={3} testID="hotels-grid">
        {others.map((hotel) => (
          <HotelSmallTile
            key={hotel.id}
            hotel={hotel}
            guests={guests}
            {...linkTo(hotel.id)}
            action={canSave ? <SaveHeartButton hotel={hotel} namedLabel /> : null}
          />
        ))}
      </Grid>
    </>
  );
}

/**
 * The found hotels as cards, or as picks while comparing, with "Load more" under them for the next page (B10).
 */
function HotelResultList({ compare, look = "cards", place, ...cards }: HotelResultsProps) {
  const { hotels } = cards;
  const picks = compare?.comparing ? compare : null;
  const Cards = look === "tiles" ? OtherHotels : HotelCards;
  return (
    <Stack gap={look === "tiles" ? 3.5 : 5}>
      {picks ? (
        <ComparePicks hotels={hotels} picks={picks} />
      ) : (
        <Cards {...cards} hotels={hotels} place={place} />
      )}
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
