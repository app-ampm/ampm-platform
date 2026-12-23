import { View } from "react-native";

import { Card, Grid, useLayoutAt } from "@ampm/ui";

import { MediaRow, type MediaRowProps } from "./media-row";
import { MediaTile } from "./media-tile";
import type { MediaItem } from "./media.format";

export interface MediaListProps<Item extends MediaItem> extends Pick<
  MediaRowProps<Item>,
  "onEdit" | "onDelete"
> {
  readonly items: readonly Item[];
}

/**
 * Photos and videos, a hotel's or a vendor's: one card of rows on a phone, picture cards three across from 768. Rows
 * and cards hold no state of their own (the editor and the confirm live on the screen), so swapping them when the
 * window crosses 768 loses nothing.
 *
 *   <MediaList items={items} onEdit={manager.startEdit} onDelete={manager.startDelete} />
 */
export function MediaList<Item extends MediaItem>({
  items,
  onEdit,
  onDelete,
}: MediaListProps<Item>) {
  const isWide = useLayoutAt("md");
  if (!isWide) {
    return (
      <Card tone="paper" padding="none" className="px-4.5 py-1.5" testID="media-list">
        {items.map((item, index) => (
          <MediaRow
            key={item.id}
            media={item}
            onEdit={onEdit}
            onDelete={onDelete}
            isFirst={index === 0}
          />
        ))}
      </Card>
    );
  }
  return (
    <View testID="media-list">
      <Grid columns={{ md: 3 }} gap={4} testID="media-grid">
        {items.map((item) => (
          <MediaTile key={item.id} media={item} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </Grid>
    </View>
  );
}
