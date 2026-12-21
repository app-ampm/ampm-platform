import { FilterChip, Row } from "@ampm/ui";

import type { PlaceRegion } from "./places.format";

export interface DestinationRegionsProps {
  readonly total: number;
  readonly regions: readonly PlaceRegion[];
  /** The region on show; null for every place. */
  readonly selected: string | null;
  readonly onSelect: (region: string | null) => void;
}

/** The places by region, each with how many it has: nothing to choose while every region has only one. */
export function DestinationRegions({
  total,
  regions,
  selected,
  onSelect,
}: DestinationRegionsProps) {
  if (regions.length < 2 || regions.length === total) return null;
  return (
    <Row gap={2} wrap accessibilityLabel="Regions">
      <FilterChip
        label="All"
        count={total}
        selected={selected === null}
        onPress={() => onSelect(null)}
      />
      {regions.map(({ name, count }) => (
        <FilterChip
          key={name}
          label={name}
          count={count}
          selected={selected === name}
          onPress={() => onSelect(name)}
        />
      ))}
    </Row>
  );
}
