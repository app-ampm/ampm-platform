import { Pressable, View } from "react-native";

import { cn, focusRingStyles } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

interface SmallPhoto {
  readonly id: string;
  readonly thumbnailUrl: string;
}

export interface PhotoPressProps {
  readonly uri: string;
  readonly label: string;
  readonly onPress: () => void;
  /** Its size: "h-56 w-full". */
  readonly className: string;
  readonly testID: string;
}

/** A photo that opens over the whole window. */
export const PhotoPress = ({ uri, label, onPress, className, testID }: PhotoPressProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className={cn("overflow-hidden rounded", className, focusRingStyles)}
    testID={testID}
  >
    <MediaImage uri={uri} alt="" radius="none" cachePolicy="memory" className="h-full w-full" />
  </Pressable>
);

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
        <PhotoPress
          key={photo.id}
          uri={photo.thumbnailUrl}
          label={labelOf(photo)}
          onPress={() => onOpen(photo.id)}
          className="h-20 w-20"
          testID={`photo-${photo.id}`}
        />
      ))}
    </View>
  );
}
