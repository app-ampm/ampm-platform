import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Band, PhotoHero, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { AskAboutDatesButton, CompareButton } from "./hotel-actions";

export interface HotelClosingProps {
  readonly hotel: HotelDetailView;
  /** The hotel's own last picture; without one the question stands on a plain band. */
  readonly image: MediaGalleryItem | null;
  /** "19 to 21 November 2027", when the client has told AMPM. */
  readonly dates: string | null;
}

/** The page's last word at a desk, and its one gold button: whether the hotel is free on their dates (AHotel). */
export function HotelClosing({ hotel, image, dates }: HotelClosingProps) {
  return (
    <PhotoHero
      photo={{
        picture: image ? (
          <MediaImage
            uri={image.webUrl}
            alt={image.caption ?? `Photo of ${hotel.name}`}
            radius="none"
            className="absolute inset-0 h-full w-full"
          />
        ) : null,
      }}
      fade="band"
      className={image ? "min-h-112" : "min-h-64"}
      testID="hotel-closing"
    >
      <Band columnClassName="flex-row flex-wrap items-end justify-between gap-x-14 gap-y-5.5 pb-12">
        <View className="shrink gap-3">
          <Text variant="title" aria-level={2} className="lg:text-6xl">
            {dates ? `Is ${dates} free?` : "Is it free on your dates?"}
          </Text>
          <Text>We’ll ask the hotel about your dates, rooms and prices.</Text>
        </View>
        <View className="flex-row gap-3">
          <AskAboutDatesButton hotel={hotel} label="Ask us to check" size="md" />
          <CompareButton hotel={hotel} />
        </View>
      </Band>
    </PhotoHero>
  );
}
