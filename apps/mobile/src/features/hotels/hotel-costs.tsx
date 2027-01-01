import type { ReactNode } from "react";
import { View } from "react-native";

import type { ClientRateItemView, HotelRatesView } from "@ampm/core";
import { Card, MoneyText, Text, cn } from "@ampm/ui";

import { costsChecked, hotelCosts, type CostRow } from "./hotel-costs.format";
import { priceRangeUnit, rateAmounts } from "./hotels.format";

/** One rate: its name and what it is for, what it includes, and the amount at the end. Old ones are grey. */
function RateRow({ row, isOld }: { readonly row: CostRow; readonly isOld: boolean }) {
  const tone = isOld ? "muted" : "primary";
  return (
    <View className="flex-row flex-wrap justify-between gap-x-3.5 border-t border-subtle py-2.5">
      <View className="shrink grow basis-32">
        <Text variant="bodySmall" tone={tone} className="lg:text-sm">
          {`${row.name}, `}
          <Text variant="bodySmall" tone="muted" className="lg:text-sm">
            {row.unit}
          </Text>
        </Text>
        {row.inclusions ? (
          <Text variant="bodySmall" tone="muted" className="lg:text-sm">
            {row.inclusions}
          </Text>
        ) : null}
      </View>
      {row.percent ? (
        <Text variant="data" weight="bold" tone={tone} className="lg:text-sm">
          {row.percent}
        </Text>
      ) : (
        <MoneyText {...rateAmounts(row.item)} weight="bold" tone={tone} className="lg:text-sm" />
      )}
    </View>
  );
}

interface HeadlineProps {
  readonly title: string;
  readonly item: ClientRateItemView;
  readonly isOld: boolean;
}

/** The price a hotel is known by, big enough to find first: "₹65–80 lakh". */
function Headline({ title, item, isOld }: HeadlineProps) {
  return (
    <View className="pb-4">
      <Text variant="subheading" weight="bold" aria-level={2}>
        {title}
      </Text>
      <MoneyText
        {...rateAmounts(item)}
        inWords
        variant="stat"
        tone={isOld ? "muted" : "primary"}
        className="py-1.5 md:text-5.5xl xl:text-6xl"
        testID="hotel-headline-price"
      />
      <Text variant="bodySmall" tone="muted" className="lg:text-sm">
        {[item.itemType === "room_rate" ? priceRangeUnit(item.unit) : null, item.inclusions]
          .filter(Boolean)
          .join(". ")
          .replace(/^./u, (first) => first.toUpperCase())}
      </Text>
    </View>
  );
}

/** How old the amounts are and what they are worth, beside them always. */
function Checked({ rates }: { readonly rates: HotelRatesView }) {
  const checked = costsChecked(rates, new Date());
  if (!checked) return null;
  return (
    <Text variant="bodySmall" className="border-t border-subtle pt-3.5 lg:text-sm">
      <Text
        variant="bodySmall"
        weight="bold"
        tone={checked.isOld ? "accent" : "primary"}
        className="lg:text-sm"
      >
        {checked.when}
      </Text>
      {` ${checked.note}`}
    </Text>
  );
}

/** Where the hotel shares its prices on request: no amounts at all (AC-04). */
function OnRequest() {
  return (
    <View className="gap-2">
      <Text variant="heading" className="font-display-semibold">
        Prices on request
      </Text>
      <Text variant="bodySmall">
        This hotel shares its prices on request. Ask us and we will get them for your dates.
      </Text>
    </View>
  );
}

export interface HotelCostsProps {
  readonly rates: HotelRatesView;
  /** Under the amounts: asking about the dates, a question to AMPM. */
  readonly children?: ReactNode;
  readonly className?: string | undefined;
}

/**
 * What the hotel costs, on the page's ivory card (AHotel): what a wedding comes to, a row for each rate, and the day
 * they were checked. Old rates are grey and say their day.
 */
export function HotelCosts({ rates, children, className }: HotelCostsProps) {
  const { headline, rows } = hotelCosts(rates);
  const isOld = rates.status === "stale";
  const hasAmounts = headline !== null || rows.length > 0;
  return (
    <Card
      tone="ivory"
      className={cn("gap-0 px-5 py-6 md:p-8", className)}
      accessibilityLabel="What it costs"
      testID="hotel-costs"
    >
      {headline ? <Headline {...headline} isOld={isOld} /> : null}
      {hasAmounts && !headline ? (
        <Text variant="heading" className="pb-4 font-display-semibold">
          What it costs
        </Text>
      ) : null}
      {rows.map((row) => (
        <RateRow key={row.key} row={row} isOld={isOld} />
      ))}
      {hasAmounts ? <Checked rates={rates} /> : <OnRequest />}
      {children ? <View className="gap-1.5 pt-4.5">{children}</View> : null}
    </Card>
  );
}
