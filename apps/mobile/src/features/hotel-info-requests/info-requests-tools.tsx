import { FilterChip, ScrollRow, Select } from "@ampm/ui";

import { FiltersButton } from "@/components/filters-button";
import { ListTools } from "@/components/list-tools";

import {
  hiddenFilters,
  quickViewOf,
  REQUEST_VIEWS,
  type InfoRequestFiltersProps,
} from "./info-requests-filters";

/** What the picker says while the filters show something no quick view does. */
const PICKED = { value: "picked", label: "Picked in Filters" };

/** Opens the sheet with every filter: beside the title on a phone, in the row over the forms at a desk. */
export function RequestsFiltersButton({
  filters,
  onMore,
  isPhone,
}: Omit<InfoRequestFiltersProps, "onChange"> & { readonly isPhone: boolean }) {
  return (
    <FiltersButton
      count={hiddenFilters(filters)}
      isPhone={isPhone}
      onPress={onMore}
      testID="requests-more-filters"
    />
  );
}

/** The quick views on a phone: a chip each, in one row that moves sideways. */
export function RequestsChips({ filters, onChange }: Omit<InfoRequestFiltersProps, "onMore">) {
  const chosen = quickViewOf(filters);
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which forms"
      testID="requests-filters"
    >
      {REQUEST_VIEWS.map((option) => (
        <FilterChip
          key={option.key}
          label={option.label}
          selected={chosen === option}
          onPress={() => onChange({ ...filters, ...option.view })}
          testID={`requests-view-${option.key}`}
        />
      ))}
    </ScrollRow>
  );
}

/**
 * The row over the hotel forms at a desk, in the team's new look: which of them to show, and the sheet with every
 * filter.
 *
 *   <RequestsTools filters={filters} onChange={setFilters} onMore={() => setSheet("filters")} />
 */
export function RequestsTools({ filters, onChange, onMore }: InfoRequestFiltersProps) {
  const chosen = quickViewOf(filters);
  return (
    <ListTools testID="requests-filters">
      <Select
        look="pill"
        label="Show"
        value={chosen?.key ?? PICKED.value}
        isOn={chosen?.key !== "all"}
        options={[
          ...REQUEST_VIEWS.map(({ key, label }) => ({ value: key, label })),
          ...(chosen ? [] : [PICKED]),
        ]}
        onChange={(next) => {
          const option = REQUEST_VIEWS.find(({ key }) => key === next);
          if (option) onChange({ ...filters, ...option.view });
        }}
        testID="requests-show"
      />
      <RequestsFiltersButton filters={filters} onMore={onMore} isPhone={false} />
    </ListTools>
  );
}
