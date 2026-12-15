import { View } from "react-native";

import type { HotelDetailView, MediaGalleryItem } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { photoGroups } from "./hotel-detail.format";

const COLUMNS = 3;

function rowsOf<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += size)
    rows.push(items.slice(start, start + size));
  return rows;
}

/** Pictures three to a row; a short last row keeps the tiles their size. */
function PhotoGrid({ images }: { readonly images: readonly MediaGalleryItem[] }) {
  return (
    <Stack gap={2}>
      {rowsOf(images, COLUMNS).map((row) => (
        <Row key={row[0]?.id} gap={2}>
          {row.map((item) => (
            <MediaImage
              key={item.id}
              uri={item.thumbnailUrl}
              alt={item.caption ?? "Hotel photo"}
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

/**
 * The client-visible pictures (CP-05), grouped by what they show (Slice 12): the hotel's own, then each
 * room category's and venue's, each under its name. A hotel whose photos show no room or venue gets one
 * grid with no heading, as before.
 */
export function HotelGallery({ hotel }: { readonly hotel: HotelDetailView }) {
  const groups = photoGroups(hotel);
  if (groups.length === 1 && groups[0]?.key === "hotel") {
    return <PhotoGrid images={groups[0].images} />;
  }
  return (
    <Stack gap={4}>
      {groups.map((group) => (
        <Stack key={group.key} gap={2} testID={`hotel-photos-${group.key}`}>
          <Text variant="label" tone="primary">
            {group.title}
          </Text>
          <PhotoGrid images={group.images} />
        </Stack>
      ))}
    </Stack>
  );
}
