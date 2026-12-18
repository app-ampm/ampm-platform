import type { ReactNode } from "react";
import { View } from "react-native";

import { useStaffDestinations } from "@ampm/api-client";
import { hotelStaffFreshness, hotelStatus, type HotelStaffFreshness } from "@ampm/core";
import { Button, Row, Select, Stack, Text } from "@ampm/ui";

import {
  ANY,
  catalogueFilterCount,
  FRESHNESS_LABELS,
  NO_CATALOGUE_FILTERS,
  STATUS_LABELS,
  type CatalogueFilters,
} from "./hotel-catalogue-filters";

export interface HotelCatalogueFilterRowProps {
  readonly filters: CatalogueFilters;
  readonly onChange: (filters: CatalogueFilters) => void;
  readonly freshness: HotelStaffFreshness | null;
  readonly onFreshness: (freshness: HotelStaffFreshness | null) => void;
}

function Slot({ children }: { readonly children: ReactNode }) {
  return <View className="min-w-40 flex-1 md:w-48 md:flex-none">{children}</View>;
}

const FRESHNESS_OPTIONS = [
  { value: ANY, label: "Any freshness" },
  ...hotelStaffFreshness.options.map((value) => ({ value, label: FRESHNESS_LABELS[value].label })),
];

const STATUS_OPTIONS = [
  { value: ANY, label: "Every status" },
  ...hotelStatus.options.map((value) => ({ value, label: STATUS_LABELS[value] })),
];

function FreshnessPicker({ freshness, onFreshness }: HotelCatalogueFilterRowProps) {
  return (
    <Slot>
      <Select
        label="Freshness"
        value={freshness ?? ANY}
        options={FRESHNESS_OPTIONS}
        onChange={(value) => {
          const parsed = hotelStaffFreshness.safeParse(value);
          onFreshness(parsed.success ? parsed.data : null);
        }}
        sheetTitle="Freshness"
        testID="hotels-filter-freshness"
      />
    </Slot>
  );
}

function DestinationPicker({ filters, onChange }: HotelCatalogueFilterRowProps) {
  const destinations = useStaffDestinations();
  const options = (destinations.data ?? []).map((d) => ({ value: d.id, label: d.name }));
  return (
    <Slot>
      <Select
        label="Destination"
        value={filters.destinationId}
        options={[{ value: ANY, label: "All destinations" }, ...options]}
        onChange={(destinationId) => onChange({ ...filters, destinationId })}
        searchable
        sheetTitle="Destination"
        testID="hotels-filter-destination"
      />
    </Slot>
  );
}

function StatusPicker({ filters, onChange }: HotelCatalogueFilterRowProps) {
  return (
    <Slot>
      <Select
        label="Status"
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...filters, status })}
        sheetTitle="Status"
        testID="hotels-filter-status"
      />
    </Slot>
  );
}

/**
 * The catalogue's filters (TW-21): freshness, destination and status, then Clear filters while any is
 * set, and under them what the chosen freshness means.
 */
export function HotelCatalogueFilterRow(props: HotelCatalogueFilterRowProps) {
  const count = catalogueFilterCount(props.filters, props.freshness);
  const clear = (): void => {
    props.onChange(NO_CATALOGUE_FILTERS);
    props.onFreshness(null);
  };
  return (
    <Stack gap={2} testID="hotels-filter-row">
      <Row gap={3} align="end" wrap>
        <FreshnessPicker {...props} />
        <DestinationPicker {...props} />
        <StatusPicker {...props} />
        {count > 0 ? (
          <Button variant="ghost" size="sm" icon="x" onPress={clear} testID="hotels-filter-clear">
            Clear filters
          </Button>
        ) : null}
      </Row>
      {props.freshness ? (
        <Text variant="bodySmall" tone="muted" testID="hotels-freshness-note">
          {FRESHNESS_LABELS[props.freshness].note}
        </Text>
      ) : null}
    </Stack>
  );
}
