import { View } from "react-native";

import type { MediaGalleryItem } from "@ampm/core";
import { Row, Stack } from "@ampm/ui";

import { MediaImage } from "./media-image";

const COLUMNS = 3;

function rowsOf<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += size)
    rows.push(items.slice(start, start + size));
  return rows;
}

export interface PhotoGridProps {
  readonly images: readonly MediaGalleryItem[];
  /** Said of a picture that has no caption: "Hotel photo". */
  readonly fallbackAlt: string;
}

/**
 * Pictures a client may see, three to a row; a short last row keeps the tiles their size.
 *
 *   <PhotoGrid images={hotel.gallery} fallbackAlt="Hotel photo" />
 */
export function PhotoGrid({ images, fallbackAlt }: PhotoGridProps) {
  return (
    <Stack gap={2}>
      {rowsOf(images, COLUMNS).map((row) => (
        <Row key={row[0]?.id} gap={2}>
          {row.map((item) => (
            <MediaImage
              key={item.id}
              uri={item.thumbnailUrl}
              alt={item.caption ?? fallbackAlt}
              className="aspect-square flex-1"
            />
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, index) => (
            <View key={`space-${index}`} className="flex-1" />
          ))}
        </Row>
      ))}
    </Stack>
  );
}
