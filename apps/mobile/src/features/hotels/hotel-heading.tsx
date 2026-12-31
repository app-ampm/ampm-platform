import type { ReactNode } from "react";

import { starsLabel, type HotelDetailView } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { destinationLabel } from "./hotels.format";

export interface HotelHeadingProps {
  readonly hotel: HotelDetailView;
  /** At the name's right on a desk: the save heart. */
  readonly trailing?: ReactNode;
}

/** The hotel's name in Cormorant Garamond, with where it is and its stars on the line above. */
export function HotelHeading({ hotel, trailing }: HotelHeadingProps) {
  const where = [
    destinationLabel(hotel.destination),
    hotel.starCategory ? starsLabel(hotel.starCategory) : null,
  ].filter(Boolean);
  return (
    <Row gap={4} align="center" testID="hotel-heading">
      <Stack gap={1} className="flex-1">
        <Text weight="semibold" tone="muted" className="text-md lg:text-lg">
          {where.join(", ")}
        </Text>
        <Text variant="title" accessibilityRole="header" className="text-4xl lg:text-5.5xl">
          {hotel.name}
        </Text>
      </Stack>
      {trailing}
    </Row>
  );
}
