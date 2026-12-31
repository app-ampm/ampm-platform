import { Grid, Skeleton } from "@ampm/ui";

/** One hotel a row on a phone, four at a wide desk. */
export const HOTEL_CARD_COLUMNS = { base: 1, md: 2, lg: 3, xl: 4 } as const;
/** The search's smaller tiles on a phone, two beside each other. */
export const HOTEL_TILE_COLUMNS = { base: 2, md: 2 } as const;

const LOADING_CARDS = ["first", "second", "third", "fourth"] as const;

interface HotelCardsLoadingProps {
  readonly testID: string;
  readonly look?: "cards" | "tiles" | undefined;
}

/** Card-sized skeletons laid out as the hotel cards will be, so nothing jumps when they arrive. */
export function HotelCardsLoading({ testID, look = "cards" }: HotelCardsLoadingProps) {
  const isTiles = look === "tiles";
  return (
    <Grid
      columns={isTiles ? HOTEL_TILE_COLUMNS : HOTEL_CARD_COLUMNS}
      gap={isTiles ? 3 : 5}
      testID={testID}
    >
      {LOADING_CARDS.map((key) => (
        <Skeleton key={key} className={isTiles ? "h-48 w-full" : "h-96 w-full"} />
      ))}
    </Grid>
  );
}
