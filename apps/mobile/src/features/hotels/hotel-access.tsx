import type { HotelDetailView } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { accessLines } from "./hotel-detail.format";

/**
 * How to get to the hotel (CP-05; Slice 12): the locality, the nearest airport, railway station and
 * city centre with distance and drive time, and the hotel's notes, each under its label. Nothing when
 * the hotel gave none of it.
 */
export function HotelAccess({ hotel }: { readonly hotel: HotelDetailView }) {
  const lines = accessLines(hotel.access);
  if (lines.length === 0) return null;
  return (
    <Stack gap={2} testID="hotel-access">
      <Text variant="eyebrow">Getting there</Text>
      {lines.map((line) => (
        <Row key={line.label} gap={2} align="start">
          <Text variant="bodySmall" tone="muted" className="w-28">
            {line.label}
          </Text>
          <Text variant="bodySmall" className="flex-1">
            {line.text}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}
