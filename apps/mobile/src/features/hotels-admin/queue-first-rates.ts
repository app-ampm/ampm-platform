import { clientAmount, formatAmount, type HotelRateItemType, type RateCardView } from "@ampm/core";

import { clientRateItems } from "./client-rates";

/** The prices somebody asks a hotel about first, in the order they are asked (AChecks). */
const ASKED: readonly { readonly type: HotelRateItemType; readonly label: string }[] = [
  { type: "room_rate", label: "Room, a night" },
  { type: "per_plate_veg", label: "Veg plate" },
  { type: "per_plate_non_veg", label: "Non-veg plate" },
  { type: "venue_rental", label: "Venue" },
];

/**
 * What clients are shown of a hotel's prices today, a line for each kind: "Room, a night", "₹12,500 to ₹16,000". It is
 * what the caller reads out to ask whether it still holds; AMPM's own lines are never in it.
 *
 *   askedRates(cards.data ?? []); // [{ key: "room_rate", label: "Room, a night", value: "₹12,500 to ₹16,000" }]
 */
export function askedRates(
  cards: readonly RateCardView[],
): { readonly key: string; readonly label: string; readonly value: string }[] {
  const items = clientRateItems(cards).filter(({ unit }) => unit !== "percent");
  return ASKED.flatMap(({ type, label }) => {
    const priced = items.filter(({ itemType }) => itemType === type);
    if (priced.length === 0) return [];
    const low = Math.min(...priced.map(({ amount }) => amount.minor));
    const high = Math.max(...priced.map(({ amount, amountMax }) => (amountMax ?? amount).minor));
    const from = formatAmount(clientAmount(low));
    return [
      {
        key: type,
        label,
        value: high > low ? `${from} to ${formatAmount(clientAmount(high))}` : from,
      },
    ];
  });
}
