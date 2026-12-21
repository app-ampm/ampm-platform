import type { HotelPriceRange } from "@ampm/core";
import { MoneyText, Row, Text, type TextProps } from "@ampm/ui";

import { priceRangeAmounts, priceRangeUnit } from "./hotels.format";

export interface HotelPriceProps {
  /** Null for a hotel whose rates are on request. */
  readonly range: HotelPriceRange | null;
  /** The figures' size: `text-base` on a phone's card, `text-xl` at a desk. */
  readonly className?: TextProps["className"];
}

/** What a hotel costs, for a card: "₹18,000–24,000 a night", or that the price is on request. */
export function HotelPrice({ range, className = "" }: HotelPriceProps) {
  if (!range) {
    return (
      <Text weight="extrabold" className={className}>
        Rates on request
      </Text>
    );
  }
  return (
    <Row gap={1.5} align="end" wrap>
      <MoneyText {...priceRangeAmounts(range)} weight="extrabold" className={className} />
      <Text variant="bodySmall" tone="muted">
        {priceRangeUnit(range.unit)}
      </Text>
    </Row>
  );
}
