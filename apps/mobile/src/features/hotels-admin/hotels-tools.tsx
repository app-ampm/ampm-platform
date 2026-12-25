import { useStaffDestinations } from "@ampm/api-client";
import { hotelStatus, type HotelStaffFreshness } from "@ampm/core";
import { Button, ScrollRow, Select } from "@ampm/ui";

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

interface ChecksProps extends FiltersProps {
  /** How many hotels have old rates; undefined when the reader's dashboard has no count. */
  readonly oldRates: number | undefined;
}

/** The search over the hotels, for a phone's header and a desk's row. */
export const hotelSearch = ({ filters, search }: CatalogueFilterControls): ListSearch => ({
  label: "Search hotels",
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
      sheetTitle="Destination"
      testID="hotels-filter-destination"
    />
  );
}

/** How well a hotel's facts are kept, each choice with what it means. */
function ChecksPicker({ filters: { freshness, setFreshness }, oldRates }: ChecksProps) {
  return (
    <Select<HotelStaffFreshness | typeof ANY>
      look="pill"
      label="Checks"
      value={freshness ?? ANY}
      isOn={freshness !== null}
      options={[
        { value: ANY, label: "Any" },
        ...FRESHNESS_ORDER.map((value) => ({
          value,
          label:
            value === "stale" && oldRates
              ? `${FRESHNESS_LABELS[value].label} (${oldRates})`
              : FRESHNESS_LABELS[value].label,
          description: FRESHNESS_LABELS[value].note,
        })),
      ]}
      onChange={(next) => setFreshness(next === ANY ? null : next)}
      sheetTitle="How well they are kept"
      testID="hotels-filter-checks"
    />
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
    <Button variant="ghost" size="sm" icon="x" onPress={clear} testID="hotels-filter-clear">
      Clear filters
    </Button>
  );
}

/** What narrows the hotels on a phone: one row, which moves sideways once what is chosen is long. */
export function HotelsPhoneFilters(props: ChecksProps) {
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which hotels"
      testID="hotels-filter-row"
    >
      <PlacePicker {...props} />
      <ChecksPicker {...props} />
      <StatusPicker {...props} />
      <ClearButton {...props} />
    </ScrollRow>
  );
}

/**
 * The row over the hotels at a desk, in the team's new look: the search, the place, how well a hotel's facts are kept
 * and its status.
 *
 *   <HotelsTools filters={filters} oldRates={27} />
 */
export function HotelsTools(props: ChecksProps) {
  return (
    <ListTools search={hotelSearch(props.filters)} testID="hotels-filter-row">
      <PlacePicker {...props} />
      <ChecksPicker {...props} />
      <StatusPicker {...props} />
      <ClearButton {...props} />
    </ListTools>
  );
}
