import { View } from "react-native";

import type { HotelDetailView, HotelRatesView } from "@ampm/core";
import { cn, MoneyText, Stack, Text, useLargeText } from "@ampm/ui";

import { AskAboutDatesButton, SaveButton, type HotelPagePermissions } from "./hotel-actions";
import { headlineUnit } from "./hotel-page.format";
import { headlineRate, rateAmounts } from "./hotels.format";

export interface HotelFooterProps {
  readonly hotel: HotelDetailView;
  readonly permissions: HotelPagePermissions;
}

/** The price a hotel is known by, short enough to stand beside the button; the page has it in full. */
function BarPrice({ rates }: { readonly rates: HotelRatesView }) {
  const item = headlineRate(rates);
  if (!item)
    return (
      <Text weight="extrabold" className="shrink">
        Rates on request
      </Text>
    );
  return (
    <Stack gap={0} className="shrink">
      <MoneyText {...rateAmounts(item)} short weight="extrabold" className="text-xl" />
      <Text variant="caption" tone="muted">
        {headlineUnit(item)}
      </Text>
    </Stack>
  );
}

/**
 * The bar that stays at the foot of the hotel's phone page: the price, and the page's one main action:
 * asking about the dates, or the save for an account that may only keep a list.
 */
export function HotelFooter({ hotel, permissions }: HotelFooterProps) {
  const { canRequest, canSave } = permissions;
  // Large text: the button goes under the price and takes the width, so its label is said whole.
  const isStacked = useLargeText();
  const button = isStacked ? "self-stretch" : "flex-1";
  return (
    <View className={cn(isStacked ? "gap-2" : "flex-row items-center justify-between gap-3.5")}>
      <BarPrice rates={hotel.rates} />
      {canRequest ? (
        <AskAboutDatesButton hotel={hotel} label="Ask about my dates" className={button} />
      ) : canSave ? (
        <SaveButton hotel={hotel} className={button} />
      ) : null}
    </View>
  );
}
