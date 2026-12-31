import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { middleCopy } from "@/components/middle-copy";

import { picturesLabel, type HotelSection } from "./hotel-page.format";
import { HotelPicture } from "./hotel-picture";
import { galleryImages } from "./hotels.format";

export interface HotelMosaicProps {
  readonly hotel: HotelDetailView;
  /** Opens the photos (or the videos) from the count over the first picture. */
  readonly onShowAll: (section: HotelSection) => void;
}

/** A small picture beside the first. */
function SidePicture({ image }: { readonly image: MediaGalleryItem }) {
  return (
    <View className="flex-1 overflow-hidden rounded-2xl">
      <MediaImage
        uri={middleCopy(image)}
        alt={image.caption ?? "Hotel photo"}
        radius="none"
        className="h-full w-full"
      />
    </View>
  );
}

/**
 * The pictures across the top of the hotel's page at a desk: the first one large, up to two more beside it,
 * and the way to all of them on the first. A hotel without any shows its name on one low panel.
 */
export function HotelMosaic({ hotel, onShowAll }: HotelMosaicProps) {
  const images = galleryImages(hotel);
  const beside = images.slice(1, 3);
  const label = picturesLabel(hotel, "desk");
  return (
    <Row
      gap={3.5}
      align="stretch"
      className={images.length > 0 ? "h-96 xl:h-112" : "h-64"}
      testID="hotel-mosaic"
    >
      <View className="flex-1 justify-end overflow-hidden rounded-3xl p-5.5">
        {/* The picture fills the card behind the button, so it stands out of the layout's flow. */}
        <HotelPicture hotel={hotel} className="absolute inset-0" />
        {label ? (
          <Button
            variant="paper"
            icon="images"
            onPress={() => onShowAll(images.length > 0 ? "photos" : "videos")}
          >
            {label}
          </Button>
        ) : null}
      </View>
      {beside.length > 0 ? (
        <View className="w-64 gap-3.5 xl:w-72">
          {beside.map((image) => (
            <SidePicture key={image.id} image={image} />
          ))}
        </View>
      ) : null}
    </Row>
  );
}
