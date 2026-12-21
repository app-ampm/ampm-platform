import type { HotelDetailView } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

/** The hotel in its own words (CP-05): what it is, whose it is and what it has. */
export function HotelAbout({ hotel }: { readonly hotel: HotelDetailView }) {
  return (
    <Stack gap={4} testID="hotel-about">
      {hotel.description ? <Text className="lg:text-lg">{hotel.description}</Text> : null}
      {hotel.parentGroup ? <Text tone="muted">{`Part of ${hotel.parentGroup}`}</Text> : null}
      {hotel.facilities.length > 0 ? (
        <Stack gap={2}>
          <Text weight="bold">What it has</Text>
          <Row gap={2} wrap>
            {hotel.facilities.map((name) => (
              <StatusChip key={name} label={name} tone="neutral" icon={null} />
            ))}
          </Row>
        </Stack>
      ) : null}
    </Stack>
  );
}
