import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { formatShortAmount, type HotelView } from "@ampm/core";
import { cn, focusRingStyles, pagePress, Text, type PageLink } from "@ampm/ui";

import { HotelPhoto } from "./hotel-photo";
import { HotelRateDay } from "./hotel-price";
import { destinationLabel, priceRangeAmounts, priceRangeUnit } from "./hotels.format";
import { cardSpoken, tooSmall } from "./search.format";

export interface HotelSmallTileProps extends PageLink {
  readonly hotel: HotelView;
  readonly guests: number | null;
  /** The heart over the picture, beside the pressable tile. */
  readonly action?: ReactNode;
}

function priceLine({ summary }: HotelView): string {
  if (!summary.priceRange) return "Rates on request";
  const { amount, amountMax } = priceRangeAmounts(summary.priceRange);
  return `${formatShortAmount(amount, amountMax)} ${priceRangeUnit(summary.priceRange.unit)}`;
}

/** One of the other hotels on a phone (AmHotels): a small picture, its name, its rate and when that was checked. */
export function HotelSmallTile({ hotel, guests, action, ...link }: HotelSmallTileProps) {
  const spoken = cardSpoken(hotel, guests, new Date());
  const small = tooSmall(hotel.summary, guests);
  return (
    <View className="grow">
      <Pressable
        {...pagePress(link)}
        accessibilityLabel={`${hotel.name} in ${destinationLabel(hotel.destination)}. ${spoken}`}
        className={cn("grow rounded active:opacity-80 web:cursor-pointer", focusRingStyles)}
      >
        <HotelPhoto hotel={hotel} className="h-28 w-full rounded" isSmall />
        <Text variant="heading" accessibilityRole="none" className="pt-2 text-xl">
          {hotel.name}
        </Text>
        <Text variant="caption" tone="muted" className="pb-0.5 pt-1">
          {priceLine(hotel)}
        </Text>
        <HotelRateDay summary={hotel.summary} />
        {small ? (
          <Text variant="caption" tone="accent">
            {small}
          </Text>
        ) : null}
      </Pressable>
      {action ? (
        <View pointerEvents="box-none" className="absolute right-1.5 top-1.5">
          {action}
        </View>
      ) : null}
    </View>
  );
}
