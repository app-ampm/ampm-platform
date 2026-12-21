import type { MediaAssetView } from "@ampm/core";
import { cn, Row, Stack, Text } from "@ampm/ui";

import { MediaChips } from "./media-chips";
import { MediaItemActions } from "./media-item-actions";
import { MediaThumb } from "./media-thumb";
import { mediaName } from "./media.format";

export interface MediaRowProps {
  readonly media: MediaAssetView;
  readonly onEdit: (media: MediaAssetView) => void;
  readonly onDelete: (media: MediaAssetView) => void;
  /** The first row of the card has no line above it. */
  readonly isFirst?: boolean | undefined;
}

/** One photo or video on a phone: the picture, its name and chips, then edit and remove under them. */
export function MediaRow({ media, onEdit, onDelete, isFirst = false }: MediaRowProps) {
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
        <MediaItemActions media={media} onEdit={onEdit} onDelete={onDelete} />
      </Stack>
    </Row>
  );
}
