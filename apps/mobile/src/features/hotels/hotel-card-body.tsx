import { View } from "react-native";

import type { HotelView } from "@ampm/core";
import { Row, StatusChip, Text } from "@ampm/ui";

import { HotelPhoto } from "./hotel-photo";
import { HotelPrice } from "./hotel-price";
import { holdsChip, hotelCardLine, rateChip } from "./search.format";

export interface HotelCardBodyProps {
  readonly hotel: HotelView;
  /** How many guests are coming, so the card says whether they fit; null when nobody has said. */
  readonly guests: number | null;
}

/** The card's words: the name, where and how big it is, the price, and whether the guests fit. */
function HotelCardWords({ hotel, guests }: HotelCardBodyProps) {
  const chips = [holdsChip(hotel.summary, guests), rateChip(hotel.summary, new Date())];
  return (
    <View className="gap-1 px-4 pb-3.5 pt-3 md:min-w-0 md:flex-1 md:px-1.5 md:pb-0.5 md:pt-1">
      <Text variant="heading" numberOfLines={2} className="text-2xl md:text-3xl">
        {hotel.name}
      </Text>
      <Text variant="bodySmall" tone="muted" numberOfLines={1} className="md:text-md">
        {hotelCardLine(hotel)}
      </Text>
      <View className="mt-0.5 justify-center md:mt-1.5 md:flex-1 md:justify-start">
        <HotelPrice range={hotel.summary.priceRange} className="text-base md:text-lg" />
      </View>
      <Row gap={1.5} wrap className="mt-1.5">
        {chips.map((chip) =>
          chip ? (
            <StatusChip key={chip.label} label={chip.label} tone={chip.tone} icon={chip.icon} />
          ) : null,
        )}
      </Row>
    </View>
  );
}

/** A hotel's picture and words, for the paper card of a search result and of a saved hotel. */
export function HotelCardBody({ hotel, guests }: HotelCardBodyProps) {
  return (
    <>
      <HotelPhoto hotel={hotel} className="h-32 w-full rounded-none md:h-40 md:w-52 md:rounded" />
      <HotelCardWords hotel={hotel} guests={guests} />
    </>
  );
}
