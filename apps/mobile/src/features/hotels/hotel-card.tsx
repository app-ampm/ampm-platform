import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelView } from "@ampm/core";
import { Card } from "@ampm/ui";

import { HotelCardBody } from "./hotel-card-body";
import { destinationLabel } from "./hotels.format";
import { cardSpoken } from "./search.format";

export interface HotelCardProps {
  readonly hotel: HotelView;
  readonly onPress: () => void;
  /** How many guests are coming, so the card says whether they fit; null when nobody has said. */
  readonly guests?: number | null | undefined;
  /** The heart over the picture. It stands beside the pressable card, never inside it. */
  readonly action?: ReactNode;
}

/**
 * A hotel the search found (App-Search, Portal-Search): a paper card with its picture on top, beside its
 * words from 768. The whole card opens the hotel; the heart over the picture saves it, and stands beside
 * the pressable card so a screen reader reaches it on its own (WCAG 1.3.1).
 *
 *   <HotelCard hotel={hotel} guests={300} onPress={open} action={<SaveHeartButton hotel={hotel} />} />
 */
export function HotelCard({ hotel, onPress, guests = null, action }: HotelCardProps) {
  const spoken = cardSpoken(hotel.summary, guests, new Date());
  return (
    <View className="grow">
      <Card
        tone="paper"
        padding="none"
        onPress={onPress}
        accessibilityLabel={`${hotel.name} in ${destinationLabel(hotel.destination)}. ${spoken}`}
        className="grow md:flex-row md:gap-4 md:rounded-2xl md:p-3.5"
      >
        <HotelCardBody hotel={hotel} guests={guests} />
      </Card>
      {action ? (
        // Over the picture's corner, outside the button the card is: the picture spans a phone's card and
        // is 208 wide, 14 in, from 768.
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 top-0 items-end p-2.5 md:left-3.5 md:right-auto md:top-3.5 md:w-52 md:p-2"
        >
          {action}
        </View>
      ) : null}
    </View>
  );
}
