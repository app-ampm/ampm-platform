import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { HotelDetailView } from "@ampm/core";
import { Band, Button, PhotoHero, Text, uiCopy, useLayoutAt } from "@ampm/ui";

import { BackLink, type BackLinkProps } from "@/components/back-link";
import { ClockOverPicture } from "@/components/clock-over-picture";

import { SaveHeartButton, type HotelPagePermissions } from "./hotel-actions";
import { hotelLine, picturesLabel } from "./hotel-page.format";
import { HotelPicture } from "./hotel-picture";
import { galleryImages } from "./hotels.format";

export interface HotelTopProps {
  readonly hotel: HotelDetailView;
  readonly permissions: HotelPagePermissions;
  readonly onBack: () => void;
  readonly upLink: Pick<BackLinkProps, "label" | "href" | "onPress">;
  readonly onShowPictures: () => void;
}

/** The name in the display face and what the hotel is, in a line, on the picture's dark foot. */
function HotelHeading({ hotel }: Pick<HotelTopProps, "hotel">) {
  return (
    <View className="shrink gap-2 lg:gap-3" testID="hotel-heading">
      <Text variant="hero" className="md:text-6.5xl xl:text-7xl">
        {hotel.name}
      </Text>
      <Text className="lg:text-lg">{hotelLine(hotel)}</Text>
    </View>
  );
}

/** How many pictures there are, which opens them all; nothing where there are none. */
function PicturesButton({
  hotel,
  onShowPictures,
}: Pick<HotelTopProps, "hotel" | "onShowPictures">) {
  const isDesk = useLayoutAt("lg");
  const label = picturesLabel(hotel);
  if (!label) return null;
  return (
    <Button
      variant="night"
      size={isDesk ? "md" : "sm"}
      icon="images"
      onPress={onShowPictures}
      className="self-end border-strong"
      testID="hotel-show-pictures"
    >
      {label}
    </Button>
  );
}

/** Over a phone's picture: the round arrow back, and the heart, unless the save is the gold button at the page's foot. */
function PhoneControls({ hotel, permissions, onBack }: HotelTopProps) {
  const insets = useSafeAreaInsets();
  return (
    // The status bar's height is the device's own measure.
    <View className="flex-row justify-between px-5 pt-2" style={{ marginTop: insets.top }}>
      <ClockOverPicture />
      <Button
        variant="night"
        size="sm"
        icon="arrow-left"
        accessibilityLabel={uiCopy.screenHeader.back}
        onPress={onBack}
      />
      {permissions.canSave && permissions.canRequest ? <SaveHeartButton hotel={hotel} /> : null}
    </View>
  );
}

/**
 * The hotel's own first picture across the window with its name on it (AHotel); on a phone it runs up under the clock,
 * with the way back and the heart over it. A hotel without a picture has a plain band, never another place's.
 */
export function HotelTop(props: HotelTopProps) {
  const { hotel, upLink, onShowPictures } = props;
  const isDesk = useLayoutAt("lg");
  const hasPicture = galleryImages(hotel).length > 0 || hotel.coverUrl !== null;
  return (
    <PhotoHero
      photo={{
        picture: hasPicture ? (
          <HotelPicture hotel={hotel} className="absolute inset-0 h-full w-full" />
        ) : null,
      }}
      top={
        isDesk ? (
          <Band columnClassName="pt-5">
            <BackLink {...upLink} />
          </Band>
        ) : (
          <PhoneControls {...props} />
        )
      }
      className={hasPicture ? "min-h-112 lg:min-h-160" : "min-h-80"}
      testID="hotel-top"
    >
      <Band columnClassName="gap-4 pb-4 lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:pb-9">
        {isDesk ? null : <PicturesButton hotel={hotel} onShowPictures={onShowPictures} />}
        <HotelHeading hotel={hotel} />
        {isDesk ? <PicturesButton hotel={hotel} onShowPictures={onShowPictures} /> : null}
      </Band>
    </PhotoHero>
  );
}
