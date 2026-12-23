import type { HotelDetailView } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { PhotoGrid } from "@/components/photo-grid";

import { photoGroups } from "./hotel-detail.format";

/**
 * The client-visible pictures (CP-05), grouped by what they show (Slice 12): the hotel's own, then each
 * room category's and venue's, each under its name. A hotel whose photos show no room or venue gets one
 * grid with no heading, as before.
 */
export function HotelGallery({ hotel }: { readonly hotel: HotelDetailView }) {
  const groups = photoGroups(hotel);
  if (groups.length === 1 && groups[0]?.key === "hotel") {
    return <PhotoGrid images={groups[0].images} fallbackAlt="Hotel photo" />;
  }
  return (
    <Stack gap={4}>
      {groups.map((group) => (
        <Stack key={group.key} gap={2} testID={`hotel-photos-${group.key}`}>
          <Text variant="label" tone="primary">
            {group.title}
          </Text>
          <PhotoGrid images={group.images} fallbackAlt="Hotel photo" />
        </Stack>
      ))}
    </Stack>
  );
}
