import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { Icon, Text, cn } from "@ampm/ui";
import { calloutStyles } from "@ampm/ui/styles";

import { hotelFit } from "./hotel-page.format";

export interface HotelFitNoteProps {
  readonly hotel: HotelDetailView;
  /** How many are coming, when the client has told AMPM. */
  readonly guests: number | null;
}

/**
 * The first thing a family asks, answered under the hotel's name: do we all fit? Settled on deep peacock,
 * or on pale gold when the hotel is too small.
 */
export function HotelFitNote({ hotel, guests }: HotelFitNoteProps) {
  const fit = hotelFit(hotel, guests);
  if (!fit) return null;
  const tooSmall = fit.fits === false;
  return (
    <View
      className={cn(calloutStyles({ look: tooSmall ? "waiting" : "good" }), "items-center lg:py-4")}
      testID="hotel-fit"
    >
      <Icon name={tooSmall ? "alert-circle" : fit.fits ? "check-circle" : "users"} size="lg" />
      <Text weight="semibold" className="flex-1 text-md lg:text-lg">
        {fit.text}
      </Text>
    </View>
  );
}
