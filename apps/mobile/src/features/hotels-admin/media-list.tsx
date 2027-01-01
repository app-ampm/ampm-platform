import { View } from "react-native";

import { Grid, useLayoutAt } from "@ampm/ui";

import { RowList } from "@/components/row-list";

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
 * Photos and videos, a hotel's or a vendor's, straight on the page: ruled rows on a phone, pictures three across from
 * 768. Rows and pictures hold no state of their own (the editor and the confirm live on the screen), so swapping them
 * when the window crosses 768 loses nothing.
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
      <View testID="media-list">
        <RowList>
          {items.map((item) => (
            <MediaRow key={item.id} media={item} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </RowList>
      </View>
    );
  }
  return (
    <View testID="media-list">
      <Grid columns={{ md: 3 }} gap={6} testID="media-grid">
        {items.map((item) => (
          <MediaTile key={item.id} media={item} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </Grid>
    </View>
  );
}
