import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelView } from "@ampm/core";
import { Card, Text, type PageLink } from "@ampm/ui";

import { HotelPhoto } from "./hotel-photo";
import { HotelPrice, HotelRateDay } from "./hotel-price";
import { destinationLabel } from "./hotels.format";
import { cardSpoken, hotelFacts, tooSmall } from "./search.format";

export interface HotelCardProps extends PageLink {
  readonly hotel: HotelView;
  /** How many guests are coming, so the card says when they do not fit; null when nobody has said. */
  readonly guests?: number | null | undefined;
  /** The heart over the picture. It stands beside the pressable card, never inside it. */
  readonly action?: ReactNode;
}

/** The hotel in words: its name and place, what it holds, and under a rule what it costs and when that was checked. */
function HotelWords({ hotel, guests }: Pick<HotelCardProps, "hotel"> & { guests: number | null }) {
  const small = tooSmall(hotel.summary, guests);
  return (
    <View className="grow gap-3.5 px-5 pb-5 pt-4.5 lg:px-6 lg:pb-6 lg:pt-5.5">
      <View className="gap-1">
        <Text variant="heading">{hotel.name}</Text>
        <Text variant="bodySmall" tone="muted" className="lg:text-sm">
          {destinationLabel(hotel.destination)}
        </Text>
      </View>
      <View className="grow">
        <Text variant="bodySmall" className="lg:text-sm">
          {hotelFacts(hotel)}
        </Text>
        {small ? (
          <Text variant="bodySmall" tone="accent" className="lg:text-sm">
            {small}
          </Text>
        ) : null}
      </View>
      <View className="flex-row flex-wrap items-end justify-between gap-x-3 gap-y-1 border-t border-subtle pt-4">
        <HotelPrice range={hotel.summary.priceRange} />
        <HotelRateDay summary={hotel.summary} />
      </View>
    </View>
  );
}

/**
 * A hotel the search found (AHotels): its picture on a panel, over its name, what it holds and what it costs. The whole
 * card opens the hotel; the heart over the picture saves it, and stands beside the pressable card so a screen reader
 * reaches it on its own (WCAG 1.3.1).
 *
 *   <HotelCard hotel={hotel} guests={300} {...linkTo(hotel.id)} action={<SaveHeartButton hotel={hotel} />} />
 */
export function HotelCard({ hotel, guests = null, action, ...link }: HotelCardProps) {
  const spoken = cardSpoken(hotel, guests, new Date());
  return (
    <View className="grow">
      <Card
        tone="paper"
        padding="none"
        {...link}
        accessibilityLabel={`${hotel.name} in ${destinationLabel(hotel.destination)}. ${spoken}`}
        className="grow overflow-hidden"
      >
        <HotelPhoto hotel={hotel} className="h-48 w-full rounded-none lg:h-56" />
        <HotelWords hotel={hotel} guests={guests} />
      </Card>
      {action ? (
        <View pointerEvents="box-none" className="absolute right-3 top-3">
          {action}
        </View>
      ) : null}
    </View>
  );
}
