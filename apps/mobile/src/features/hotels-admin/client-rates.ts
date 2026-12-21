import type { RateCardView, RateItemView } from "@ampm/core";

/*
 * What clients are shown of a hotel's rates, read from the staff rate cards the way the server serves a
 * client (AC-04.1): the checked cards' lines clients may see, else the old ones', else nothing. For the
 * hotel page's "From, for clients"; the client's own view is the server's.
 */

/** The lines clients are shown today; empty while the price is on request. */
export function clientRateItems(cards: readonly RateCardView[]): RateItemView[] {
  const shown = (status: RateCardView["status"]): RateItemView[] =>
    cards
      .filter((card) => card.status === status)
      .flatMap((card) => card.items.filter((item) => item.clientVisible));
  const checked = shown("verified");
  return checked.length > 0 ? checked : shown("stale");
}

/**
 * The lowest price clients see for a room or a venue; null while it is on request. A percentage prices
 * nothing by itself, so it never counts.
 *
 * @example
 * clientPriceFrom(items, { venueId: venue.id }); // the item, or null
 */
export function clientPriceFrom(
  items: readonly RateItemView[],
  target: { readonly venueId: string } | { readonly roomCategoryId: string },
): RateItemView | null {
  const priced = items.filter(
    (item) =>
      item.unit !== "percent" &&
      ("venueId" in target
        ? item.venueId === target.venueId
        : item.roomCategoryId === target.roomCategoryId),
  );
  return priced.reduce<RateItemView | null>(
    (lowest, item) => (lowest && lowest.amount.minor <= item.amount.minor ? lowest : item),
    null,
  );
}
