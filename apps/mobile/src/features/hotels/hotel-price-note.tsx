import type { HotelRatesView } from "@ampm/core";
import { Text } from "@ampm/ui";

import { hasRateAmounts } from "./hotels.format";

/** What the amounts are, and are not: said wherever a hotel's prices stand beside a way to ask. */
export function HotelPriceNote({ rates }: { readonly rates: HotelRatesView }) {
  if (!hasRateAmounts(rates)) return null;
  return (
    <Text tone="muted" className="text-md">
      These are ranges, not a quote. The hotel team confirms prices for your dates.
    </Text>
  );
}
