import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { PhotoFade, Sheet, Stack, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { middleCopy } from "@/components/middle-copy";
import { VideoList } from "@/components/video-list";

import { HotelGallery } from "./hotel-gallery";
import { pictureName } from "./hotel-page.format";
import { galleryImages } from "./hotels.format";

interface StripPictureProps {
  readonly hotel: HotelDetailView;
  readonly image: MediaGalleryItem;
  readonly isFirst: boolean;
}

function StripPicture({ hotel, image, isFirst }: StripPictureProps) {
  const name = pictureName(hotel, image);
  return (
    <View
      className="h-96 justify-end overflow-hidden xl:h-112"
      // The first is the widest: a run-time share, not a class.
      style={{ flexGrow: isFirst ? 1.7 : 1, flexBasis: 0 }}
    >
      <MediaImage
        uri={isFirst ? image.webUrl : middleCopy(image)}
        alt={name ?? `Photo of ${hotel.name}`}
        radius="none"
        className="absolute inset-0"
      />
      {name ? (
        <>
          <PhotoFade name="card" />
          <Text variant="label" className="px-6 pb-4.5" aria-hidden>
            {name}
          </Text>
        </>
      ) : null}
    </View>
  );
}

/** Up to three more of its pictures across a desk, each with what it shows. */
export function HotelStrip({
  hotel,
  images,
}: {
  readonly hotel: HotelDetailView;
  readonly images: readonly MediaGalleryItem[];
}) {
  return (
    <View className="flex-row gap-2" testID="hotel-strip">
      {images.map((image, index) => (
        <StripPicture key={image.id} hotel={hotel} image={image} isFirst={index === 0} />
      ))}
    </View>
  );
}

export interface HotelPicturesSheetProps {
  readonly hotel: HotelDetailView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** Every picture and video a client may see (CP-05), opened from the count over the first one. */
export function HotelPicturesSheet({ hotel, open, onClose }: HotelPicturesSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={hotel.name}
      size="full"
      isWide
      asksBeforeClosing={false}
      testID="hotel-pictures"
    >
      <Stack gap={8} testID="hotel-pictures-all">
        {galleryImages(hotel).length > 0 ? <HotelGallery hotel={hotel} /> : null}
        {hotel.videos.length > 0 ? (
          <VideoList videos={hotel.videos} fallbackLabel="Hotel video" />
        ) : null}
      </Stack>
    </Sheet>
  );
}
