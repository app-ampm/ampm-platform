import type { StaffDashboard } from "@ampm/core";
import { Card, Link, Stack, Text } from "@ampm/ui";

/**
 * T1's "Hotel database" panel: how many active hotels carry a rate card past its verification age, and
 * the way to them (the catalogue under its stale-rates filter).
 *
 *   <HotelDatabasePanel hotels={dashboard.hotels} />
 */
export function HotelDatabasePanel({
  hotels,
}: {
  readonly hotels: NonNullable<StaffDashboard["hotels"]>;
}) {
  const stale = hotels.staleRates;
  const title =
    stale === 0
      ? "Every hotel's rates are current"
      : `${stale} ${stale === 1 ? "hotel has" : "hotels have"} stale rates`;
  return (
    <Card testID="dashboard-hotels">
      <Stack gap={2}>
        <Text variant="eyebrow" tone="muted">
          Hotel database
        </Text>
        <Text variant="heading">{title}</Text>
        <Text variant="bodySmall" tone="muted">
          {`A rate card goes stale ${hotels.maxAgeDays} days after it was last verified.`}
        </Text>
        {stale > 0 ? (
          <Link href="/hotels-admin?freshness=stale" variant="standalone">
            Review stale rates →
          </Link>
        ) : null}
      </Stack>
    </Card>
  );
}
