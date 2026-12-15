import type { HotelDetailView } from "@ampm/core";
import { Icon, Row, Stack, Text } from "@ampm/ui";

import { HotelAccess } from "./hotel-access";
import { HotelLinks } from "./hotel-links";
import { hasHotelLocation } from "./hotels.format.desktop";

/**
 * Where the hotel is: its address, how to get there (Slice 12), then the links to its website and to a
 * map, the hotel's own Google Maps link first (CP-05). The phone's
 * overview ends with it; the desktop page keeps it in the side column's Location card (D6). Nothing
 * when the hotel has no address, no access detail and no link.
 */
export function HotelLocation({ hotel }: { readonly hotel: HotelDetailView }) {
  if (!hasHotelLocation(hotel)) return null;
  return (
    <Stack gap={3}>
      {hotel.address ? (
        <Row gap={2} align="start">
          <Icon name="map-pin" size="sm" tone="muted" />
          <Text variant="bodySmall" tone="muted" className="flex-1">
            {hotel.address}
          </Text>
        </Row>
      ) : null}
      <HotelAccess hotel={hotel} />
      <HotelLinks hotel={hotel} />
    </Stack>
  );
}
