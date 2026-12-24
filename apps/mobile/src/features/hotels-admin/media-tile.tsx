import { Card, Row, Stack, Text } from "@ampm/ui";

import { MediaChips } from "./media-chips";
import { MediaItemActions } from "./media-item-actions";
import type { MediaRowProps } from "./media-row";
import { MediaThumb } from "./media-thumb";
import { mediaName, type MediaItem } from "./media.format";

/**
 * One photo or video as a paper picture card (from 768): the picture across the top, its name, its chips,
 * then edit and remove. It fills its cell, so a row of tiles lines up.
 */
export function MediaTile<Item extends MediaItem>({
  media,
  onEdit,
  onDelete,
}: MediaRowProps<Item>) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="flex-1 overflow-hidden"
      testID={`media-tile-${media.id}`}
    >
      <MediaThumb media={media} size="tile" />
      <Stack gap={2.5} className="flex-1 p-4 pb-2.5">
        <Text weight="extrabold" className="text-lg" numberOfLines={2}>
          {mediaName(media)}
        </Text>
        <MediaChips media={media} />
        {onEdit && onDelete ? (
          <Row justify="end" className="mt-auto">
            <MediaItemActions media={media} onEdit={onEdit} onDelete={onDelete} />
          </Row>
        ) : null}
      </Stack>
    </Card>
  );
}
