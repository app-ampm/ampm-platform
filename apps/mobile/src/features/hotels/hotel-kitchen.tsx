import type { HotelDetailView } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { kitchenLines } from "./hotel-page.format";

/** What the kitchen cooks and what a plate costs, beside a thali; nothing when the hotel has not said. */
export function HotelKitchen({ hotel }: { readonly hotel: HotelDetailView }) {
  const lines = kitchenLines(hotel);
  if (lines.length === 0) return null;
  return (
    <Stack gap={1} className="lg:gap-2" testID="hotel-kitchen">
      <Text variant="heading" accessibilityRole="header" className="text-2xl lg:text-3xl">
        From the kitchen
      </Text>
      {lines.map((line) => (
        <Text key={line} tone="muted" className="text-md lg:text-lg">
          {line}
        </Text>
      ))}
    </Stack>
  );
}
