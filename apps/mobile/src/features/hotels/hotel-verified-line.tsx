import type { HotelDetailView } from "@ampm/core";
import { Icon, Row, Text } from "@ampm/ui";

import { profileVerifiedLabel } from "./hotel-detail.format";

/** At the foot of the hotel's page: when AMPM last checked its details (decision 14); nothing before then. */
export function HotelVerifiedLine({ hotel }: { readonly hotel: HotelDetailView }) {
  const label = profileVerifiedLabel(hotel.lastVerifiedAt);
  if (!label) return null;
  return (
    <Row gap={2} align="center" testID="hotel-verified">
      <Icon name="shield-check" size="sm" tone="muted" />
      <Text variant="bodySmall" tone="muted" className="shrink">
        {label}
      </Text>
    </Row>
  );
}
