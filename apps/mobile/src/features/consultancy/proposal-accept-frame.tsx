import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { Artwork, Button, Card, cn, Screen } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PicturePage } from "@/components/picture-page";
import { useWindowClass } from "@/navigation/use-window-class";

import { HotelPicture } from "../hotels/hotel-picture";
import { useEnquiryHotel } from "./use-enquiry-hotel";

interface PlacePictureProps {
  readonly hotel: HotelDetailView | undefined;
  readonly className: string;
}

/** The hotel's own photo, or the lit doorway of the boards until AMPM has one. */
function PlacePicture({ hotel, className }: PlacePictureProps) {
  if (hotel && (hotel.coverUrl || hotel.gallery.length > 0))
    return <HotelPicture hotel={hotel} className={className} />;
  return (
    <Artwork
      name="home-front"
      position={{ left: "50%", top: "60%" }}
      // Its sky is clear: the night it is drawn for shows through, on paper too.
      className={cn("on-night bg-surface-elevated", className)}
    />
  );
}

export interface ProposalAcceptFrameProps {
  /** Empty until the proposal has loaded. */
  readonly hotelId: string;
  readonly onBack: () => void;
  readonly children: ReactNode;
}

/** The picture and the paper the question stands on: a sheet on a phone, one wide card at a desk. */
export function ProposalAcceptFrame({ hotelId, onBack, children }: ProposalAcceptFrameProps) {
  const { isWide, isDesktop } = useWindowClass();
  const { hotel } = useEnquiryHotel(hotelId);
  if (!isWide)
    return (
      <PicturePage
        sheet="paper"
        picture={<PlacePicture hotel={hotel} className="absolute inset-0" />}
        controls={
          <Button
            variant="paper"
            size="sm"
            icon="arrow-left"
            accessibilityLabel="Back to the proposal"
            onPress={onBack}
          />
        }
        testID="accept"
      >
        <View className="gap-2.5 px-1">{children}</View>
      </PicturePage>
    );
  return (
    <Screen
      width="split"
      header={<BackLink label="Back to the proposal" onPress={onBack} />}
      testID="accept"
    >
      <Card
        tone="paper"
        padding="none"
        className={cn("overflow-hidden rounded-3xl", isDesktop && "flex-row")}
      >
        <PlacePicture hotel={hotel} className={isDesktop ? "w-5/12 self-stretch" : "h-80 w-full"} />
        <View className="min-w-0 flex-1 gap-4 px-11 py-10">{children}</View>
      </Card>
    </Screen>
  );
}
