import { useRouter } from "expo-router";

import { FilterChip, Row, Text } from "@ampm/ui";

type Param = string | string[] | undefined;

/**
 * Whether the address asks for only the active hotels with a stale rate card (`/hotels-admin?freshness=stale`,
 * the dashboard's hotel card, D-233). The route reads the param; the screen takes the answer as a prop.
 */
export function parseStaleOnly(freshness: Param): boolean {
  return (Array.isArray(freshness) ? freshness[0] : freshness) === "stale";
}

/** What the catalogue asks the API for: every hotel, or the active ones with a stale rate card. */
export function staleQuery(staleOnly: boolean) {
  return staleOnly ? ({ freshness: "stale", status: "active" } as const) : {};
}

/**
 * The stale-rates filter while it is on: its chip (tap to see every hotel again) and what it means. The
 * catalogue has no chip row otherwise, so the chip shows only while the filter is on.
 */
export function StaleRatesFilter({ on }: { readonly on: boolean }) {
  const router = useRouter();
  if (!on) return null;
  return (
    <Row gap={3} align="center" wrap testID="hotels-stale-filter">
      <FilterChip
        label="Stale rates"
        selected
        icon="check"
        onPress={() => router.setParams({ freshness: undefined })}
        testID="hotels-stale-chip"
      />
      <Text variant="bodySmall" tone="muted">
        Active hotels with a rate card past its verification age. Tap the chip to see every hotel.
      </Text>
    </Row>
  );
}
