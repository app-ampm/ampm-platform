import type { HotelMergeItem } from "@ampm/core";
import { Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { mergeItemTitle } from "./merge-review.model";

const COPY = MERGE_REVIEW_COPY.rows;

export interface MergePhotoPictureProps {
  readonly item: HotelMergeItem;
  /** The photo's signed thumbnail from the preview; undefined when it has none. */
  readonly uri: string | undefined;
}

/**
 * The photo a review item is about, so what clients see is chosen by looking at it and never by a file's
 * name; a line saying where to open it when it has no thumbnail. Nothing for an item that is no photo.
 *
 *   <MergePhotoPicture item={item} uri={preview.thumbnails[item.key]} />
 */
export function MergePhotoPicture({ item, uri }: MergePhotoPictureProps) {
  if (item.kind !== "photo") return null;
  if (uri === undefined)
    return (
      <Text tone="muted" className="text-md">
        {COPY.noPicture}
      </Text>
    );
  return (
    <MediaImage
      uri={uri}
      alt={mergeItemTitle(item)}
      contentFit="contain"
      className="aspect-video w-full rounded bg-surface-inset md:w-1/2"
      testID={`merge-picture-${item.key}`}
    />
  );
}
