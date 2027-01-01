import { View } from "react-native";

import { siteOf, type GalleryLink } from "@ampm/core";
import { Button, Card, Photo, Text } from "@ampm/ui";

import { useOpenGallery } from "./use-open-gallery";

export interface PhotosCardProps {
  /** Null while nobody at AMPM has put the link in. */
  readonly gallery: GalleryLink | null;
  /** The page's gold button is this one: it isn't while the page asks how it was. */
  readonly isMain: boolean;
}

/** Opens the photographer's own site: AMPM keeps none of the photos, and says where the press leads before it is made. */
function OpenGallery({ url, isMain }: Pick<GalleryLink, "url"> & Pick<PhotosCardProps, "isMain">) {
  const open = useOpenGallery();
  return (
    <View className="gap-2.5 pt-4">
      <Button
        variant={isMain ? "primary" : "secondary"}
        onPress={() => open(url)}
        fullWidth
        testID="photos-open"
      >
        Open the gallery
      </Button>
      <Text tone="muted" className="text-xs">{`Opens ${siteOf(url)}`}</Text>
    </View>
  );
}

/**
 * The family's photos and film (AFeedback): the link AMPM put in, or that it is still to come.
 *
 *   <PhotosCard gallery={after.gallery} isMain />
 */
export function PhotosCard({ gallery, isMain }: PhotosCardProps) {
  return (
    <Card padding="none" className="p-5 md:px-8 md:py-7" testID="after-photos">
      <Photo name="tree2" className="h-52 w-full rounded md:h-72" />
      <Text variant="heading" accessibilityRole="header" className="pt-5">
        Your photos
      </Text>
      <Text className="pt-1.5 text-md">
        {gallery
          ? (gallery.note ?? "They are ready to look at and to keep.")
          : "They come here as soon as they are ready. We’ll tell you."}
      </Text>
      {gallery ? <OpenGallery url={gallery.url} isMain={isMain} /> : null}
    </Card>
  );
}
