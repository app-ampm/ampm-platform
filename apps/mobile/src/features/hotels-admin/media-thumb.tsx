import { View } from "react-native";

import { useMediaDownloadUrl } from "@ampm/api-client";
import { cn, Icon } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import type { MediaItem } from "./media.format";

/** row: the 80 square beside a row's text; tile: the full width of a picture card, at 16:9. */
export type MediaThumbSize = "row" | "tile";

const SIZE_CLASS: Record<MediaThumbSize, string> = {
  row: "h-20 w-20 rounded",
  tile: "aspect-video w-full rounded-none",
};

export interface MediaThumbProps {
  readonly media: MediaItem;
  readonly size: MediaThumbSize;
}

/** The thumbnail: a signed link for a scanned-clean photo, or a status-coloured placeholder otherwise. */
export function MediaThumb({ media, size }: MediaThumbProps) {
  const isVideo = media.kind === "video";
  const clean = media.scanStatus === "clean";
  // A download URL is minted only for a clean asset; a video has no thumbnail derivative (that download is a
  // 404), so only an image mints a preview — a video keeps the film placeholder.
  const asks = clean && !isVideo && media.thumbnailUrl === undefined;
  const link = useMediaDownloadUrl(media.id, "thumbnail", asks);
  const url = asks ? link.data?.url : media.thumbnailUrl;
  if (clean && !isVideo && url) {
    return (
      <MediaImage
        uri={url}
        alt={media.caption ?? ""}
        className={SIZE_CLASS[size]}
        radius={size === "row" ? "md" : "none"}
        testID={`media-thumb-${media.id}`}
      />
    );
  }
  const placeholder = media.scanStatus === "rejected" ? "x-circle" : isVideo ? "video" : "image";
  return (
    <View
      className={cn("shrink-0 items-center justify-center bg-surface-inset", SIZE_CLASS[size])}
      testID={`media-thumb-${media.id}`}
    >
      <Icon name={placeholder} tone="muted" label={isVideo ? "Video" : undefined} />
    </View>
  );
}
