import { View } from "react-native";

import { siteOf, type GalleryLink } from "@ampm/core";
import { Artwork, Button, Card, Stack, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { useOpenGallery } from "./use-open-gallery";

export interface PhotosCardProps {
  /** Null while nobody at AMPM has put the link in. */
  readonly gallery: GalleryLink | null;
  /** The page's gold button is this one: it isn't while a phone asks how it was. */
  readonly isMain: boolean;
}

/** Opens the photographer's own site: AMPM keeps none of the photos, and says where the press leads before it is made. */
function OpenGallery({ url, isMain }: Pick<GalleryLink, "url"> & Pick<PhotosCardProps, "isMain">) {
  const open = useOpenGallery();
  return (
    <Stack gap={1.5}>
      <Button
        variant={isMain ? "primary" : "secondary"}
        onPress={() => open(url)}
        fullWidth
        testID="photos-open"
      >
        Open the gallery
      </Button>
      <Text tone="muted" align="center" className="text-sm">
        {`Opens ${siteOf(url)}`}
      </Text>
    </Stack>
  );
}

/**
 * The family's photos and film (Portal-After): the link AMPM put in, or that it is still to come.
 *
 *   <PhotosCard gallery={after.gallery} isMain />
 */
export function PhotosCard({ gallery, isMain }: PhotosCardProps) {
  const { isWide } = useWindowClass();
  return (
    <Card
      tone={isWide ? "paper" : "night"}
      padding="none"
      className="rounded-xl md:h-full md:rounded-3xl"
      testID="after-photos"
    >
      <Artwork name="photo" className="h-36 w-full md:h-48" />
      <View className="grow gap-3 p-4.5 md:px-6 md:pb-6">
        <Stack gap={1} className="grow">
          <Text variant="heading" accessibilityRole="header">
            Your photos
          </Text>
          <Text tone="muted">
            {gallery
              ? (gallery.note ?? "They are ready to look at and to keep.")
              : "They come here as soon as they are ready. We’ll tell you."}
          </Text>
        </Stack>
        {gallery ? <OpenGallery url={gallery.url} isMain={isMain} /> : null}
      </View>
    </Card>
  );
}
