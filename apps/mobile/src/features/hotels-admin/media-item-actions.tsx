import { Button, Row } from "@ampm/ui";

import { mediaName, type MediaItem } from "./media.format";

export interface MediaItemActionsProps<Item extends MediaItem = MediaItem> {
  readonly media: Item;
  readonly onEdit: (media: Item) => void;
  readonly onDelete: (media: Item) => void;
}

/** Edit and remove for one photo or video, named after it for screen readers. */
export function MediaItemActions<Item extends MediaItem>({
  media,
  onEdit,
  onDelete,
}: MediaItemActionsProps<Item>) {
  const name = mediaName(media);
  return (
    <Row>
      <Button
        variant="ghost"
        size="sm"
        icon="edit"
        accessibilityLabel={`Edit ${name}`}
        onPress={() => onEdit(media)}
        testID={`media-edit-${media.id}`}
      />
      <Button
        variant="ghost"
        size="sm"
        icon="trash"
        accessibilityLabel={`Remove ${name}`}
        onPress={() => onDelete(media)}
        testID={`media-delete-${media.id}`}
      />
    </Row>
  );
}
