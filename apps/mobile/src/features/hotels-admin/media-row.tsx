import { View } from "react-native";

import { Row } from "@ampm/ui";

import { MediaThumb } from "./media-thumb";
import { MediaWords } from "./media-words";
import type { MediaItem } from "./media.format";

export interface MediaRowProps<Item extends MediaItem = MediaItem> {
  readonly media: Item;
  /** Both left out for someone who may only look. */
  readonly onEdit?: ((media: Item) => void) | undefined;
  readonly onDelete?: ((media: Item) => void) | undefined;
}

/** One photo or video on a phone: the picture, and its words beside it. */
export function MediaRow<Item extends MediaItem>(props: MediaRowProps<Item>) {
  const { media } = props;
  return (
    <Row
      gap={3.5}
      align="start"
      className="border-t border-subtle pb-1 pt-3.5"
      testID={`media-row-${media.id}`}
    >
      <MediaThumb media={media} size="row" />
      <View className="min-w-0 flex-1">
        <MediaWords {...props} />
      </View>
    </Row>
  );
}
