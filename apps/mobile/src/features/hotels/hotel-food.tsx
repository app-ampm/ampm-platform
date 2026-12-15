import type { HotelDetailView } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import { foodFacts } from "./hotel-detail.format";

export interface HotelFoodProps {
  readonly hotel: HotelDetailView;
  /** False when a card already titles the chips (the desktop side column's "Food" card). */
  readonly showEyebrow?: boolean | undefined;
}

/**
 * The hotel's food (CP-05; Slice 12): its cuisines, and what it said about vegetarian food and alcohol,
 * as neutral chips like the facilities. An answer the hotel did not give is left out. Nothing when it
 * gave none.
 */
export function HotelFood({ hotel, showEyebrow = true }: HotelFoodProps) {
  const facts = foodFacts(hotel.food);
  if (facts.length === 0) return null;
  return (
    <Stack gap={2} testID="hotel-food">
      {showEyebrow ? <Text variant="eyebrow">Food</Text> : null}
      <Row gap={2} wrap>
        {facts.map((fact) => (
          <StatusChip key={fact} label={fact} tone="neutral" size="sm" />
        ))}
      </Row>
    </Stack>
  );
}
