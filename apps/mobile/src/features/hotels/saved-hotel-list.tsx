import type { useSavedHotels } from "@ampm/api-client";
import { EmptyState, Grid, LoadMore, QueryErrorState, Stack, type PageLink } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { HOTEL_CARD_COLUMNS, HotelCardsLoading } from "./hotel-cards-loading";
import { HotelCompareCheckbox, type HotelCompareSelection } from "./hotel-compare-select";
import { destinationLabel, SAVED_CLOSED } from "./hotels.format";
import { SavedHotelCard } from "./saved-hotel-card";
import { usePlanNeeded } from "./use-plan-needed";

export interface SavedHotelListProps {
  readonly saved: ReturnType<typeof useSavedHotels>;
  readonly compare: HotelCompareSelection;
  readonly guests: number | null;
  readonly linkTo: (hotelId: string) => PageLink;
  /** Opens the screen's note sheet for a saved hotel (by its entry id). */
  readonly onEditNote: (entryId: string) => void;
  /** The search, from the empty list; absent for an account that may not search. */
  readonly browse: PageLink | undefined;
}

/** The saved hotels in every state: loading, offline, signed out, no plan, failed, none yet, or their cards. */
export function SavedHotelList(props: SavedHotelListProps) {
  const { saved, browse } = props;
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded(SAVED_CLOSED);
  if (saved.isPending) return <HotelCardsLoading testID="saved-hotels-loading" />;
  if (saved.isError)
    return (
      <QueryErrorState
        error={saved.error}
        onRetry={() => void saved.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your saved hotels" }}
        notFound={planNeeded}
      />
    );
  if (saved.items.length === 0)
    return (
      <EmptyState
        icon="heart"
        title="No saved hotels yet"
        description="Press the heart on a hotel you like and it waits for you here."
        action={browse ? { label: "Look at hotels", variant: "primary", ...browse } : undefined}
      />
    );
  return <SavedCards {...props} />;
}

function SavedCards({ saved, compare, guests, linkTo, onEditNote }: SavedHotelListProps) {
  return (
    <Stack gap={3.5}>
      <Grid columns={HOTEL_CARD_COLUMNS} gap={3.5} testID="saved-grid">
        {saved.items.map((item) => (
          <SavedHotelCard
            key={item.id}
            item={item}
            guests={guests}
            link={linkTo(item.hotel.id)}
            onEditNote={() => onEditNote(item.id)}
            comparePick={
              compare.comparing ? (
                <HotelCompareCheckbox
                  hotelId={item.hotel.id}
                  name={item.hotel.name}
                  destinationText={destinationLabel(item.hotel.destination)}
                  selected={compare.selected}
                  onToggle={compare.toggle}
                  label="Compare"
                />
              ) : undefined
            }
          />
        ))}
      </Grid>
      <LoadMore
        hasMore={saved.hasMore}
        loading={saved.isLoadingMore}
        failed={saved.loadMoreError}
        onLoadMore={saved.loadMore}
        testID="saved-load-more"
      />
    </Stack>
  );
}
