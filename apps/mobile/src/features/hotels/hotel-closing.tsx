import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Band, PhotoHero, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { AskAboutDatesButton, CompareButton } from "./hotel-actions";
import { DATES_TITLE, type DatesAsked } from "./hotel-answers.format";

export interface HotelClosingProps {
  readonly hotel: HotelDetailView;
  /** The hotel's own last picture; without one the question stands on a plain band. */
  readonly image: MediaGalleryItem | null;
  /** "19 to 21 November 2027", when the client has told AMPM. */
  readonly dates: string | null;
  /** What came of asking already; null for whoever may not ask. */
  readonly asked: DatesAsked | null;
  readonly isDemo?: boolean | undefined;
}

/** The question, or what came of it once it was asked: a title and a sentence. */
function closingWords({ dates, asked, isDemo }: Omit<HotelClosingProps, "hotel" | "image">) {
  if (isDemo)
    return {
      title: "Do you like this one?",
      text: "Tell us your dates, and somebody at AMPM talks it over with you.",
    };
  if (asked?.enquiryId)
    return {
      title: DATES_TITLE[asked.stand],
      text: asked.line || "We speak to the hotel for you.",
    };
  return {
    title: dates ? `Is ${dates} free?` : "Is it free on your dates?",
    text: "We’ll ask the hotel about your dates, rooms and prices.",
  };
}

/**
 * The page's last word at a desk, and its one gold button: whether the hotel is free on their dates (AHotel), or, once
 * they have asked, what came of it and the way to the enquiry.
 */
export function HotelClosing(props: HotelClosingProps) {
  const { hotel, image, asked, isDemo } = props;
  const { title, text } = closingWords(props);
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
            {title}
          </Text>
          <Text>{text}</Text>
        </View>
        <View className="flex-row gap-3">
          <AskAboutDatesButton
            hotel={hotel}
            label={isDemo ? "Talk to AMPM about it" : "Ask us to check"}
            enquiryId={asked?.enquiryId}
            size="md"
          />
          <CompareButton hotel={hotel} />
        </View>
      </Band>
    </PhotoHero>
  );
}
