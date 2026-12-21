import { View } from "react-native";

import type { ClientRateItemView, HotelRatesView } from "@ampm/core";
import { MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { headlineUnit, rateLine } from "./hotel-page.format";
import { hasRateAmounts, headlineRate, percentLabel, rateAmounts } from "./hotels.format";
import { rateChip } from "./search.format";

/** A row's amount: a client amount or range in rupees, or a percentage for taxes and charges. */
function RateValue({ item }: { readonly item: ClientRateItemView }) {
  if (item.unit === "percent") return <Text weight="extrabold">{percentLabel(item)}</Text>;
  return <MoneyText {...rateAmounts(item)} weight="extrabold" className="text-base" />;
}

/** One rate: its name with what the amount is for, what it includes, and the amount at the end. */
function RateRow({ item, brief }: { readonly item: ClientRateItemView; readonly brief: boolean }) {
  return (
    <Row gap={3} justify="between" align="center" className="min-h-11 border-t border-subtle py-2">
      <Stack gap={0} className="flex-1">
        <Text tone="muted" className="text-md">
          {rateLine(item)}
        </Text>
        {item.inclusions && !brief ? (
          <Text variant="bodySmall" tone="muted">
            {item.inclusions}
          </Text>
        ) : null}
      </Stack>
      <RateValue item={item} />
    </Row>
  );
}

/** The price a hotel is known by, big enough to find first: "₹18–24K, a room, a night". */
function Headline({ rates }: { readonly rates: HotelRatesView }) {
  const item = headlineRate(rates);
  if (!item) return null;
  return (
    <Stack gap={1}>
      <MoneyText {...rateAmounts(item)} short variant="title" tone="accent" className="text-5xl" />
      <Text tone="muted" className="text-md">
        {headlineUnit(item)}
      </Text>
    </Stack>
  );
}

export interface HotelCostsProps {
  readonly rates: HotelRatesView;
  /** The rates listed under the headline; every one of them unless the caller keeps some elsewhere. */
  readonly items?: readonly ClientRateItemView[] | undefined;
  /** Names and amounts only, for a narrow card whose page also has them in full. */
  readonly brief?: boolean | undefined;
}

/**
 * What the hotel costs (App-Hotel "What it costs"): how fresh the rates are, the headline price, and a
 * row for each. Old rates show under their chip; on request shows no amounts at all (AC-04).
 */
export function HotelCosts({ rates, items = rates.items, brief = false }: HotelCostsProps) {
  const chip = rateChip({ ratesFreshness: rates.status, ratesAsOf: rates.asOf }, new Date());
  return (
    <Stack gap={3} testID="hotel-costs">
      <Row gap={2} justify="between" align="center" wrap>
        <Text variant="heading" accessibilityRole="header" className="text-2xl">
          What it costs
        </Text>
        {chip ? <StatusChip label={chip.label} tone={chip.tone} icon="calendar-check" /> : null}
      </Row>
      {hasRateAmounts(rates) ? (
        <>
          <Headline rates={rates} />
          <View className="border-b border-subtle">
            {items.map((item, index) => (
              <RateRow key={`${item.itemType}-${index}`} item={item} brief={brief} />
            ))}
          </View>
        </>
      ) : (
        <Text tone="muted">
          This hotel shares its prices on request. Ask us and we will get them for your dates.
        </Text>
      )}
    </Stack>
  );
}
