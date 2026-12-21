import type { HotelDetailView } from "@ampm/core";
import { Artwork, Row, Stack, Text } from "@ampm/ui";

import { kitchenLines } from "./hotel-page.format";

/** What the kitchen cooks and what a plate costs, beside a thali; nothing when the hotel has not said. */
export function HotelKitchen({ hotel }: { readonly hotel: HotelDetailView }) {
  const lines = kitchenLines(hotel);
  if (lines.length === 0) return null;
  return (
    <Row gap={3.5} align="center" className="lg:gap-7" testID="hotel-kitchen">
      <Artwork name="thali" className="h-28 w-28 rounded-lg lg:h-52 lg:w-52 lg:rounded-2xl" />
      <Stack gap={1} className="flex-1 lg:gap-2">
        <Text variant="heading" accessibilityRole="header" className="text-2xl lg:text-3xl">
          From the kitchen
        </Text>
        {lines.map((line) => (
          <Text key={line} tone="muted" className="text-md lg:text-lg">
            {line}
          </Text>
        ))}
      </Stack>
    </Row>
  );
}
