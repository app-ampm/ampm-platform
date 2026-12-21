import { useMediaUrl } from "@ampm/api-client";
import type { MediaVideoItem } from "@ampm/core";
import { Stack, Text, Video } from "@ampm/ui";

/**
 * One video: its signed URL resolved against the API base (the MediaImage rule), then the shared player, with
 * the caption shown as visible text beneath it. The visible caption is what conveys it on the web export —
 * there expo-video's `<video>` drops the accessibility label — so sighted and screen-reader clients both read
 * it; the player keeps the label as its own name on native (and a generic one when there is no caption).
 */
function HotelVideo({ video }: { readonly video: MediaVideoItem }) {
  const resolveMediaUrl = useMediaUrl();
  const source = resolveMediaUrl(video.url);
  if (!source) return null;
  return (
    <Stack gap={1.5}>
      <Video
        source={source}
        label={video.caption ?? "Hotel video"}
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

/** The client-visible videos (feature 9.3c): each plays inline with the platform's own controls. */
export function HotelVideos({ videos }: { readonly videos: readonly MediaVideoItem[] }) {
  return (
    <Stack gap={4}>
      {videos.map((video) => (
        <HotelVideo key={video.id} video={video} />
      ))}
    </Stack>
  );
}
