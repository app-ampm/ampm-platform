import { Grid, Skeleton } from "@ampm/ui";

/** One hotel a row on a phone and a tablet, two at a desk. */
export const HOTEL_CARD_COLUMNS = { base: 1, md: 1, lg: 2 } as const;

const LOADING_CARDS = ["first", "second", "third", "fourth"] as const;

/** Card-sized skeletons laid out as the hotel cards will be, so nothing jumps when they arrive. */
export function HotelCardsLoading({ testID }: { readonly testID: string }) {
  return (
    <Grid columns={HOTEL_CARD_COLUMNS} gap={3.5} testID={testID}>
      {LOADING_CARDS.map((key) => (
        <Skeleton key={key} className="h-64 w-full rounded-xl md:h-48 md:rounded-2xl" />
      ))}
    </Grid>
  );
}
