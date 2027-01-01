import { useStaffDestinations } from "@ampm/api-client";
import { hotelStatus } from "@ampm/core";
import { Button, FilterChip, Select } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import {
  ANY,
  catalogueFilterCount,
  FRESHNESS_LABELS,
  FRESHNESS_ORDER,
  STATUS_LABELS,
} from "./hotel-catalogue-filters";
import { hotelCountWords } from "./hotels-list.format";
import type { CatalogueFilterControls } from "./use-catalogue-filters";

interface FiltersProps {
  readonly filters: CatalogueFilterControls;
}

interface ChipsProps extends FiltersProps {
  /** How many hotels have old rates; undefined when the reader's dashboard has no count. */
  readonly oldRates: number | undefined;
}

/** The search over the hotels, for a phone's header and a desk's row. */
export const hotelSearch = ({ filters, search }: CatalogueFilterControls): ListSearch => ({
  label: "Find a hotel",
  words: filters.words,
  onSearch: search,
  testID: "hotels-search",
});

function PlacePicker({ filters: { filters, setFilters } }: FiltersProps) {
  const destinations = useStaffDestinations().data ?? [];
  return (
    <Select
      look="pill"
      label="Place"
      value={filters.destinationId}
      isOn={filters.destinationId !== ANY}
      options={[
        { value: ANY, label: "All" },
        ...destinations.map(({ id, name, hotelCount }) => ({
          value: id,
          label: name,
          description: hotelCountWords(hotelCount),
        })),
      ]}
      onChange={(destinationId) => setFilters({ ...filters, destinationId })}
      searchable
      sheetTitle="Place"
      testID="hotels-filter-destination"
    />
  );
}

/** How well a hotel's facts are kept, a chip each: every hotel, those with old rates, those never checked. */
function FreshnessChips({ filters: { freshness, setFreshness }, oldRates }: ChipsProps) {
  return (
    <>
      <FilterChip
        label="All"
        selected={freshness === null}
        onPress={() => setFreshness(null)}
        testID="hotels-freshness-any"
      />
      {FRESHNESS_ORDER.map((value) => (
        <FilterChip
          key={value}
          label={FRESHNESS_LABELS[value].label}
          count={value === "stale" ? oldRates : undefined}
          selected={freshness === value}
          accessibilityHint={FRESHNESS_LABELS[value].note}
          onPress={() => setFreshness(value)}
          testID={`hotels-freshness-${value}`}
        />
      ))}
    </>
  );
}

function StatusPicker({ filters: { filters, setFilters } }: FiltersProps) {
  return (
    <Select
      look="pill"
      label="Status"
      value={filters.status}
      isOn={filters.status !== ANY}
      options={[
        { value: ANY, label: "Any" },
        ...hotelStatus.options.map((value) => ({ value, label: STATUS_LABELS[value] })),
      ]}
      onChange={(status) => setFilters({ ...filters, status })}
      testID="hotels-filter-status"
    />
  );
}

function ClearButton({ filters: { filters, freshness, clear } }: FiltersProps) {
  if (catalogueFilterCount({ ...filters, words: "" }, freshness) === 0) return null;
  return (
    <Button variant="link" onPress={clear} testID="hotels-filter-clear">
      Clear
    </Button>
  );
}

export interface HotelsToolsProps extends ChipsProps {
  /** A phone has the search in its header. */
  readonly hasSearch: boolean;
}

/**
 * What narrows the hotels (AHotelsTeam): the search across the page, how well a hotel's facts are kept as chips, then
 * the place and the status.
 *
 *   <HotelsTools filters={filters} oldRates={27} hasSearch />
 */
export function HotelsTools({ hasSearch, ...props }: HotelsToolsProps) {
  return (
    <ListTools
      search={hasSearch ? hotelSearch(props.filters) : undefined}
      isRolling={!hasSearch}
      testID="hotels-filter-row"
    >
      <FreshnessChips {...props} />
      <PlacePicker {...props} />
      <StatusPicker {...props} />
      <ClearButton {...props} />
    </ListTools>
  );
}
