import { View } from "react-native";

import type { HotelCardSummary, HotelPriceRange } from "@ampm/core";
import { cn, Icon, MoneyText, Text } from "@ampm/ui";

import { priceRangeAmounts, priceRangeUnit } from "./hotels.format";
import { rateChip } from "./search.format";

const ALIGN = { start: "", end: "items-end", line: "flex-row items-center gap-1.5" } as const;

export interface HotelPriceProps {
  /** Null for a hotel whose rates are on request. */
  readonly range: HotelPriceRange | null;
  /** `end` at the right of a row; `line` with the unit after the amount instead of under it. */
  readonly align?: keyof typeof ALIGN | undefined;
}

/** What a hotel costs, for a card: "₹18,000–24,000" over "a night", or that the price is on request. */
export function HotelPrice({ range, align = "start" }: HotelPriceProps) {
  if (!range)
    return (
      <Text weight="semibold" tone="primary" className="text-md">
        Rates on request
      </Text>
    );
  return (
    <View className={cn("shrink", ALIGN[align])}>
      <MoneyText {...priceRangeAmounts(range)} className="text-md" />
      <Text variant="caption" tone="muted">
        {priceRangeUnit(range.unit)}
      </Text>
    </View>
  );
}

/**
 * The day a rate was last checked, which stands beside the rate wherever there is one: a tick while it is fresh, gold once
 * it is old. Nothing for a hotel whose rates are on request.
 */
export function HotelRateDay({ summary }: { readonly summary: HotelCardSummary }) {
  const rate = rateChip(summary, new Date());
  if (!rate) return null;
  const isOld = summary.ratesFreshness === "stale";
  return (
    <View className="shrink-0 flex-row items-center gap-1.5">
      {isOld ? null : <Icon name="check" size="xs" tone="primary" />}
      <Text variant="caption" tone={isOld ? "accent" : "primary"}>
        {rate.label}
      </Text>
    </View>
  );
}

/**
 * What a hotel on a card costs and the day that was checked, which stands at the right of "a night", under the amount:
 * the two would not both fit on the amount's line, and a card would be taller than the one beside it (AHotels).
 *
 *   <HotelRate summary={hotel.summary} />
 */
export function HotelRate({ summary }: { readonly summary: HotelCardSummary }) {
  const { priceRange: range } = summary;
  if (!range) return <HotelPrice range={null} />;
  return (
    <View>
      <MoneyText {...priceRangeAmounts(range)} className="text-md" />
      <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Text variant="caption" tone="muted">
          {priceRangeUnit(range.unit)}
        </Text>
        <HotelRateDay summary={summary} />
      </View>
    </View>
  );
}
