import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Artwork, Button, Row, type SceneName } from "@ampm/ui";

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

/** A small picture beside the first: the hotel's own, or a drawing, which is decoration. */
function SidePicture({
  image,
  scene,
}: {
  readonly image: MediaGalleryItem | undefined;
  readonly scene: SceneName;
}) {
  return (
    <View className="flex-1 overflow-hidden rounded-2xl">
      {image ? (
        <MediaImage
          uri={middleCopy(image)}
          alt={image.caption ?? "Hotel photo"}
          radius="none"
          className="h-full w-full"
        />
      ) : (
        <Artwork name={scene} className="h-full w-full" />
      )}
    </View>
  );
}

/**
 * The pictures across the top of the hotel's page at a desk: the first one large, two more beside it, and
 * the way to all of them on the first.
 */
export function HotelMosaic({ hotel, onShowAll }: HotelMosaicProps) {
  const images = galleryImages(hotel);
  const label = picturesLabel(hotel, "desk");
  return (
    <Row gap={3.5} align="stretch" className="h-96 xl:h-112" testID="hotel-mosaic">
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
      <View className="w-64 gap-3.5 xl:w-72">
        <SidePicture image={images[1]} scene="sangeet" />
        <SidePicture image={images[2]} scene="thali" />
      </View>
    </Row>
  );
}
