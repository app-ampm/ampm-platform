import { clientAmount, type RateItemView } from "@ampm/core";
import { MoneyText, Text } from "@ampm/ui";

/**
 * The lowest price clients see for a room or a venue in the hotel's own tables, or that it is on request.
 *
 *   <ClientPriceCell item={clientPriceFrom(items, { venueId: venue.id })} />
 */
export function ClientPriceCell({ item }: { readonly item: RateItemView | null }) {
  if (!item) {
    return (
      <Text tone="muted" className="text-md">
        On request
      </Text>
    );
  }
  return <MoneyText amount={clientAmount(item.amount.minor)} className="text-md" />;
}
