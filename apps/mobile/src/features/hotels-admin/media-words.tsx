import { Stack, Text } from "@ampm/ui";

import { MediaItemActions } from "./media-item-actions";
import type { MediaRowProps } from "./media-row";
import { MediaState } from "./media-state";
import { mediaName, type MediaItem } from "./media.format";

/** What stands with a photo or a video, under it or beside it: its name, where it stands, and Edit and Remove. */
export function MediaWords<Item extends MediaItem>({
  media,
  onEdit,
  onDelete,
}: MediaRowProps<Item>) {
  return (
    <Stack gap={1}>
      <Text weight="semibold" tone="primary" className="text-md" numberOfLines={2}>
        {mediaName(media)}
      </Text>
      <MediaState media={media} />
      {onEdit && onDelete ? (
        <MediaItemActions media={media} onEdit={onEdit} onDelete={onDelete} />
      ) : null}
    </Stack>
  );
}
