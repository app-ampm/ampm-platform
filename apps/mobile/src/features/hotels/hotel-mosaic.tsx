import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Button, Columns, PhotoPlaceholder, sceneFor, Stack, type SceneName } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { HotelBackButton } from "./hotel-hero";
import { galleryImages } from "./hotels.format";
import { mediaCountLabel } from "./hotels.format.desktop";

export interface HotelMosaicProps {
  readonly hotel: HotelDetailView;
  readonly onBack: () => void;
  /** Opens the gallery (or the videos) from the "All N photos" pill. */
  readonly onShowAll: () => void;
}

interface TileProps {
  readonly image: MediaGalleryItem | undefined;
  /** The drawing when there is no picture. */
  readonly scene: SceneName;
  /** Floats over the tile's foot: the "All N photos" pill. */
  readonly overlay?: ReactNode;
}

/**
 * A small tile: the picture, or a drawing. The drawings are decoration (the hero already
 * names the hotel's photo for screen readers), so they stay out of the accessibility tree.
 */
function SmallTile({ image, scene, overlay }: TileProps) {
  return (
    <View className="h-56 overflow-hidden rounded-lg border border-subtle">
      {image ? (
        <MediaImage
          uri={image.webUrl}
          alt={image.caption ?? "Hotel photo"}
          radius="none"
          className="h-full w-full"
        />
      ) : (
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="h-full w-full"
        >
          <PhotoPlaceholder scene={scene} className="h-full w-full rounded-none" />
        </View>
      )}
      {/* Absolute: the pill sits on the last tile's foot, as D6 draws it. */}
      {overlay ? <View className="absolute bottom-3 right-3">{overlay}</View> : null}
    </View>
  );
}

/** The large first tile, two rows tall, with the back button over its top-left corner. */
function HeroTile({ hotel, onBack }: Pick<HotelMosaicProps, "hotel" | "onBack">) {
  const photo = galleryImages(hotel)[0];
  return (
    <View className="flex-1 overflow-hidden rounded-xl border border-subtle">
      {photo ? (
        <MediaImage
          uri={photo.webUrl}
          alt={photo.caption ?? `Photo of ${hotel.name}`}
          radius="none"
          className="h-full w-full"
        />
      ) : (
        <PhotoPlaceholder
          scene={sceneFor(hotel.destination.name, hotel.id)}
          place={hotel.destination.name}
          className="h-full w-full rounded-none"
        />
      )}
      {/* Absolute: the back button floats over the photo's corner, as on the phone (P4). */}
      <View className="absolute left-4 top-4">
        <HotelBackButton onPress={onBack} />
      </View>
    </View>
  );
}

/**
 * D6's photo mosaic across the page: the first picture in a 2fr tile two rows tall, the next four in
 * 1fr tiles beside it (column by column, as D6's grid flows them), 10 apart, with a drawing
 * wherever the media library has no picture yet, and the photo and video count on the last tile.
 */
export function HotelMosaic({ hotel, onBack, onShowAll }: HotelMosaicProps) {
  const images = galleryImages(hotel);
  const count = mediaCountLabel(hotel);
  const pill = count ? (
    <Button variant="night" size="sm" onPress={onShowAll}>
      {count}
    </Button>
  ) : null;
  return (
    <Columns ratios={[2, 1, 1]} gap={2.5} testID="hotel-mosaic">
      <HeroTile hotel={hotel} onBack={onBack} />
      <Stack gap={2.5}>
        <SmallTile image={images[1]} scene="garden" />
        <SmallTile image={images[3]} scene="thali" />
      </Stack>
      <Stack gap={2.5}>
        <SmallTile image={images[2]} scene="wedding" />
        <SmallTile image={images[4]} scene="sangeet" overlay={pill} />
      </Stack>
    </Columns>
  );
}
