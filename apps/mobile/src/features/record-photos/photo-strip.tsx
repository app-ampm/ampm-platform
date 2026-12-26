import { Pressable, View } from "react-native";

import { cn, focusRingStyles } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

interface SmallPhoto {
  readonly id: string;
  readonly thumbnailUrl: string;
}

export interface PhotoStripProps<Photo extends SmallPhoto> {
  readonly photos: readonly Photo[];
  /** What a screen reader says of one: "Photo by Hanna Roy, 17:42". */
  readonly labelOf: (photo: Photo) => string;
  readonly onOpen: (photoId: string) => void;
}

/**
 * The photos of a record, each in small, to open one over the whole window.
 *
 *   <PhotoStrip photos={photos} labelOf={(photo) => `Photo by ${photo.by.name}`} onOpen={setOpen} />
 */
export function PhotoStrip<Photo extends SmallPhoto>(props: PhotoStripProps<Photo>) {
  const { photos, labelOf, onOpen } = props;
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {photos.map((photo) => (
        <Pressable
          key={photo.id}
          accessibilityRole="button"
          accessibilityLabel={labelOf(photo)}
          onPress={() => onOpen(photo.id)}
          className={cn("h-20 w-20 overflow-hidden rounded-lg", focusRingStyles)}
          testID={`photo-${photo.id}`}
        >
          <MediaImage
            uri={photo.thumbnailUrl}
            alt=""
            radius="none"
            cachePolicy="memory"
            className="h-full w-full"
          />
        </Pressable>
      ))}
    </View>
  );
}
