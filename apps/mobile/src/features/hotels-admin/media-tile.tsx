import { View } from "react-native";

import type { MediaRowProps } from "./media-row";
import { MediaThumb } from "./media-thumb";
import { MediaWords } from "./media-words";
import type { MediaItem } from "./media.format";

/** One photo or video from 768: the picture, and its words under it. */
export function MediaTile<Item extends MediaItem>(props: MediaRowProps<Item>) {
  const { media } = props;
  return (
    <View className="flex-1 gap-3" testID={`media-tile-${media.id}`}>
      <MediaThumb media={media} size="tile" />
      <MediaWords {...props} />
    </View>
  );
}
