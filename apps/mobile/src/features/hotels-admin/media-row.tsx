import { cn, Row, Stack, Text } from "@ampm/ui";

import { MediaChips } from "./media-chips";
import { MediaItemActions } from "./media-item-actions";
import { MediaThumb } from "./media-thumb";
import { mediaName, type MediaItem } from "./media.format";

export interface MediaRowProps<Item extends MediaItem = MediaItem> {
  readonly media: Item;
  /** Both left out for someone who may only look. */
  readonly onEdit?: ((media: Item) => void) | undefined;
  readonly onDelete?: ((media: Item) => void) | undefined;
  /** The first row of the card has no line above it. */
  readonly isFirst?: boolean | undefined;
}

/** One photo or video on a phone: the picture, its name and chips, then edit and remove under them. */
export function MediaRow<Item extends MediaItem>({
  media,
  onEdit,
  onDelete,
  isFirst = false,
}: MediaRowProps<Item>) {
  return (
    <Row
      gap={3}
      align="start"
      className={cn("py-3", !isFirst && "border-t border-subtle")}
      testID={`media-row-${media.id}`}
    >
      <MediaThumb media={media} size="row" />
      <Stack gap={1.5} className="flex-1">
        <Text weight="extrabold" className="text-lg" numberOfLines={2}>
          {mediaName(media)}
        </Text>
        <MediaChips media={media} />
        {onEdit && onDelete ? (
          <MediaItemActions media={media} onEdit={onEdit} onDelete={onDelete} />
        ) : null}
      </Stack>
    </Row>
  );
}
