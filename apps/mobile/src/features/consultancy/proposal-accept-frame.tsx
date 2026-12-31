import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHotel } from "@ampm/api-client";
import type { HotelDetailView } from "@ampm/core";
import { Button, PhotoFade, PhotoPanel, Screen, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { ClockOverPicture } from "@/components/clock-over-picture";

import { HotelPicture } from "../hotels/hotel-picture";

const FILLS = "absolute inset-0 h-full w-full";

/** The hotel's own photo, or a plain panel with its name until AMPM has one. */
function PlacePicture({ hotel }: { readonly hotel: HotelDetailView | undefined }) {
  if (hotel && (hotel.coverUrl || hotel.gallery.length > 0))
    return <HotelPicture hotel={hotel} className={FILLS} />;
  return <PhotoPanel name={hotel?.name} className={FILLS} />;
}

export interface ProposalAcceptFrameProps {
  /** Empty until the proposal has loaded. */
  readonly hotelId: string;
  readonly onBack: () => void;
  readonly children: ReactNode;
}

/** Over the page on a phone: the picture under the clock, with the round way back on it. */
function PictureOnTop({ hotelId, onBack }: Pick<ProposalAcceptFrameProps, "hotelId" | "onBack">) {
  const { data: hotel } = useHotel(hotelId);
  const insets = useSafeAreaInsets();
  return (
    // The status bar's height is the device's own measure.
    <View className="overflow-hidden" style={{ paddingTop: insets.top }}>
      <ClockOverPicture />
      <PlacePicture hotel={hotel} />
      <PhotoFade name="phone" />
      <View className="h-40 px-5 pt-2 md:h-64">
        <Button
          variant="night"
          size="sm"
          icon="arrow-left"
          accessibilityLabel="Back to the proposal"
          onPress={onBack}
          className="self-start"
        />
      </View>
    </View>
  );
}

/** The hotel's picture and the question beside it (AAccept): down the page's left at a desk, across its top on a phone. */
export function ProposalAcceptFrame({ hotelId, onBack, children }: ProposalAcceptFrameProps) {
  const isDesk = useLayoutAt("lg");
  const { data: hotel } = useHotel(hotelId);
  if (!isDesk)
    return (
      <Screen
        width="bands"
        edges="bleed"
        contentClassName="grow gap-0 px-0 pb-9 pt-0"
        testID="accept"
      >
        <PictureOnTop hotelId={hotelId} onBack={onBack} />
        <View className="grow gap-3.5 px-5 md:gap-6 md:px-8">{children}</View>
      </Screen>
    );
  return (
    <Screen width="bands" contentClassName="grow gap-0 px-0 pb-0 pt-0" testID="accept">
      <View className="min-h-160 grow flex-row">
        <View className="w-5/12">
          <PlacePicture hotel={hotel} />
        </View>
        <View className="min-w-0 flex-1 justify-center gap-7.5 py-11 pl-16 pr-18">
          <BackLink label="Back to the proposal" onPress={onBack} />
          {children}
        </View>
      </View>
    </Screen>
  );
}
