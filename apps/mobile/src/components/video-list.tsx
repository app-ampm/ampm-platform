import { useMediaUrl } from "@ampm/api-client";
import type { MediaVideoItem } from "@ampm/core";
import { Stack, Text, Video } from "@ampm/ui";

export interface VideoListProps {
  readonly videos: readonly MediaVideoItem[];
  /** Said of a video that has no caption: "Hotel video". */
  readonly fallbackLabel: string;
}

/**
 * One video: its signed URL resolved against the API base (the MediaImage rule), then the shared player, with
 * the caption shown as visible text beneath it. The visible caption is what conveys it on the web export —
 * there expo-video's `<video>` drops the accessibility label — so sighted and screen-reader clients both read
 * it; the player keeps the label as its own name on native (and a generic one when there is no caption).
 */
function VideoWithCaption({
  video,
  fallbackLabel,
}: Pick<VideoListProps, "fallbackLabel"> & { readonly video: MediaVideoItem }) {
  const resolveMediaUrl = useMediaUrl();
  const source = resolveMediaUrl(video.url);
  if (!source) return null;
  return (
    <Stack gap={1.5}>
      <Video
        source={source}
        label={video.caption ?? fallbackLabel}
        className="aspect-video w-full"
        radius="lg"
      />
      {video.caption ? (
        <Text variant="bodySmall" tone="muted">
          {video.caption}
        </Text>
      ) : null}
    </Stack>
  );
}

/**
 * The videos a client may see (feature 9.3c): each plays inline with the platform's own controls.
 *
 *   <VideoList videos={hotel.videos} fallbackLabel="Hotel video" />
 */
export function VideoList({ videos, fallbackLabel }: VideoListProps) {
  return (
    <Stack gap={4}>
      {videos.map((video) => (
        <VideoWithCaption key={video.id} video={video} fallbackLabel={fallbackLabel} />
      ))}
    </Stack>
  );
}
