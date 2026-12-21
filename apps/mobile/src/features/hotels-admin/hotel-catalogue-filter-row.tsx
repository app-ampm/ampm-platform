import type { ReactNode } from "react";
import { View } from "react-native";

import { useStaffDestinations } from "@ampm/api-client";
import { hotelStatus, type HotelStaffFreshness } from "@ampm/core";
import { Button, FilterChip, Row, Select, Stack, Text } from "@ampm/ui";

import {
  ANY,
  catalogueFilterCount,
  FRESHNESS_LABELS,
  FRESHNESS_ORDER,
  STATUS_LABELS,
  type CatalogueFilters,
} from "./hotel-catalogue-filters";

export interface HotelCatalogueFilterRowProps {
  readonly filters: CatalogueFilters;
  readonly onChange: (filters: CatalogueFilters) => void;
  readonly freshness: HotelStaffFreshness | null;
  readonly onFreshness: (freshness: HotelStaffFreshness | null) => void;
  /** How many hotels have old rates, for that chip; undefined when the reader's dashboard has no count. */
  readonly oldRates?: number | undefined;
  readonly onClear: () => void;
}

function Slot({ children }: { readonly children: ReactNode }) {
  return <View className="min-w-40 flex-1 md:w-52 md:flex-none">{children}</View>;
}

const STATUS_OPTIONS = [
  { value: ANY, label: "Every status" },
  ...hotelStatus.options.map((value) => ({ value, label: STATUS_LABELS[value] })),
];

type ChipsProps = Pick<HotelCatalogueFilterRowProps, "freshness" | "onFreshness" | "oldRates">;

/** How well a hotel's facts are kept: one chip each, the chosen one in cream. */
function FreshnessChips({ freshness, onFreshness, oldRates }: ChipsProps) {
  return (
    <Row gap={2} wrap testID="hotels-freshness">
      <FilterChip
        label="All"
        selected={freshness === null}
        onPress={() => onFreshness(null)}
        testID="hotels-freshness-any"
      />
      {FRESHNESS_ORDER.map((value) => (
        <FilterChip
          key={value}
          label={FRESHNESS_LABELS[value].label}
          count={value === "stale" ? oldRates : undefined}
          selected={freshness === value}
          onPress={() => onFreshness(value)}
          testID={`hotels-freshness-${value}`}
        />
      ))}
    </Row>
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
 * The catalogue's filters (Admin-Hotels, TW-21): a chip for how well the hotels are kept, with what the
 * chosen one means under them, then destination and status, and Clear while any is set.
 *
 *   <HotelCatalogueFilterRow filters={filters} onChange={setFilters} freshness={null}
 *     onFreshness={setFreshness} onClear={clear} />
 */
export function HotelCatalogueFilterRow(props: HotelCatalogueFilterRowProps) {
  const { filters, freshness, onClear } = props;
  const count = catalogueFilterCount({ ...filters, words: "" }, freshness);
  return (
    <Stack gap={3} testID="hotels-filter-row">
      <FreshnessChips {...props} />
      {freshness ? (
        <Text tone="muted" testID="hotels-freshness-note">
          {FRESHNESS_LABELS[freshness].note}
        </Text>
      ) : null}
      <Row gap={3} align="end" wrap>
        <DestinationPicker {...props} />
        <StatusPicker {...props} />
        {count > 0 ? (
          <Button variant="ghost" size="sm" icon="x" onPress={onClear} testID="hotels-filter-clear">
            Clear filters
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}
