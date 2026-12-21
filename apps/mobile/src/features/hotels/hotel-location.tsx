import type { HotelDetailView } from "@ampm/core";
import { Icon, Row, Stack, Text } from "@ampm/ui";

import { accessLines } from "./hotel-detail.format";
import { HotelLinks } from "./hotel-links";

/**
 * Where the hotel is (CP-05): its address, how far the airport, the station and the city are, and the
 * links to its website and to a map. Links out, never a picture of a map (D-248).
 */
export function HotelLocation({ hotel }: { readonly hotel: HotelDetailView }) {
  const lines = accessLines(hotel.access);
  return (
    <Stack gap={4} testID="hotel-location">
      {hotel.address ? (
        <Row gap={2.5} align="start">
          <Icon name="map-pin" />
          <Text weight="semibold" className="flex-1">
            {hotel.address}
          </Text>
        </Row>
      ) : null}
      {lines.length > 0 ? (
        <Stack gap={0}>
          {lines.map((line) => (
            <Row
              key={line.label}
              gap={3}
              justify="between"
              align="center"
              className="min-h-11 border-t border-subtle py-2"
            >
              <Text tone="muted" className="text-md">
                {line.label}
              </Text>
              <Text weight="bold" className="flex-1 text-right text-md">
                {line.text}
              </Text>
            </Row>
          ))}
        </Stack>
      ) : null}
      <HotelLinks hotel={hotel} />
    </Stack>
  );
}
