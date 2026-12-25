import { useVendorCategories } from "@ampm/api-client";
import { indiaDay, type VendorCounts } from "@ampm/core";
import { Button, DateRangeField, FilterChip, Row, Select, Stack, Text } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import { useVendorPermissions } from "./use-vendor-permissions";
import type { VendorsState } from "./use-vendors-state";
import {
  ANY_STATUS,
  NO_VENDOR_FILTERS,
  vendorDaysError,
  vendorFilterCount,
} from "./vendor-filters";
import { vendorCountWords, VENDOR_STATUS_OPTIONS } from "./vendors.format";

const ANY_DAYS = [{ key: "all", label: "Any" }] as const;
const EVERY_KIND = "all";

interface StateProps {
  readonly state: VendorsState;
}

/** The search over the vendors, for a phone's header and a desk's row. */
export const vendorSearch = (state: VendorsState): ListSearch => ({
  label: "Search vendors",
  hint: "Name or city",
  words: state.search,
  onSearch: state.setSearch,
  testID: "vendors-search",
});

/** What they do: each kind of work some vendor of the filtered list has, with how many do it. */
function WorkPicker({ state, counts }: StateProps & { readonly counts: VendorCounts | undefined }) {
  const categories = useVendorCategories().data?.items ?? [];
  const countOf = new Map(counts?.categories.map((one) => [one.categoryId, one.count]));
  const offered = categories.filter(({ id }) => countOf.has(id) || id === state.categoryId);
  return (
    <Select
      look="pill"
      label="Work"
      value={state.categoryId ?? EVERY_KIND}
      isOn={state.categoryId !== null}
      options={[
        { value: EVERY_KIND, label: "All" },
        ...offered.map(({ id, name }) => ({
          value: id,
          label: name,
          description: vendorCountWords(countOf.get(id) ?? 0),
        })),
      ]}
      onChange={(next) => state.setCategoryId(next === EVERY_KIND ? null : next)}
      searchable
      sheetTitle="What they do"
      testID="vendors-work"
    />
  );
}

function StatusPicker({ state: { filters, setFilters } }: StateProps) {
  return (
    <Select
      look="pill"
      label="Status"
      value={filters.status}
      isOn={filters.status !== ANY_STATUS}
      options={[{ value: ANY_STATUS, label: "Any" }, ...VENDOR_STATUS_OPTIONS]}
      onChange={(status) => setFilters({ ...filters, status })}
      sheetTitle="Where we stand"
      testID="vendors-filter-status"
    />
  );
}

/** The days somebody needs a vendor, and leaving out who is taken; for the few who read when one is free. */
function DaysPicker({ state: { filters, setFilters } }: StateProps) {
  const { days } = useVendorPermissions();
  if (!days.canRead) return null;
  const isAsking = filters.days.from !== undefined && vendorDaysError(filters.days) === undefined;
  return (
    <>
      <DateRangeField
        look="pill"
        label="Free on"
        value={filters.days}
        onChange={(next) => setFilters({ ...filters, days: next })}
        presets={ANY_DAYS}
        earliest={indiaDay(new Date())}
        sheetTitle="The days you need them"
        testID="vendors-filter-days"
      />
      {isAsking ? (
        <FilterChip
          kind="filter"
          label="Leave out who is taken"
          selected={filters.onlyFree}
          onPress={() => setFilters({ ...filters, onlyFree: !filters.onlyFree })}
          testID="vendors-filter-free"
        />
      ) : null}
    </>
  );
}

/** Why the days picked cannot be asked about, under the row they were picked in. */
function DaysError({ state }: StateProps) {
  const error = vendorDaysError(state.filters.days);
  if (error === undefined) return null;
  return (
    <Text role="alert" weight="bold" className="text-alert" testID="vendors-days-error">
      {error}
    </Text>
  );
}

/** Picking several to change where AMPM stands with them, for whoever may. */
function PickSeveral({ state, isPhone }: StateProps & { readonly isPhone: boolean }) {
  const { canEdit } = useVendorPermissions();
  if (!canEdit) return null;
  const isPicking = state.picked !== null;
  return (
    <Button
      variant={isPicking ? "ink" : "night"}
      icon="list-checks"
      accessibilityLabel={isPicking ? "Stop picking vendors" : "Pick several vendors"}
      onPress={isPicking ? state.stopPicking : state.startPicking}
      testID="vendors-pick"
    >
      {isPhone ? (isPicking ? "Stop picking" : "Pick several") : undefined}
    </Button>
  );
}

/** Opens a phone's filters; it says how many of them are on. */
export function VendorsFiltersButton({ state }: StateProps) {
  const count = vendorFilterCount(state.filters);
  return (
    <Button
      variant={count > 0 ? "ink" : "night"}
      size="sm"
      icon="sliders"
      accessibilityLabel={count === 0 ? "Filters" : `Filters, ${count} on`}
      aria-expanded={state.areFiltersOpen}
      onPress={state.toggleFilters}
      testID="vendors-filters-toggle"
    />
  );
}

/** A phone's filters, on a line of their own while they are open. */
export function VendorsPhoneFilters({ state }: StateProps) {
  if (!state.areFiltersOpen) return null;
  return (
    <Stack gap={2.5}>
      <Row gap={2.5} wrap testID="vendors-filter-row">
        <StatusPicker state={state} />
        <DaysPicker state={state} />
        <PickSeveral state={state} isPhone />
        {vendorFilterCount(state.filters) > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            icon="x"
            onPress={() => state.setFilters(NO_VENDOR_FILTERS)}
            testID="vendors-filter-clear"
          >
            Clear filters
          </Button>
        ) : null}
      </Row>
      <DaysError state={state} />
    </Stack>
  );
}

/**
 * The row over the vendors at a desk, in the team's new look: the search, what they do, where AMPM stands with them and
 * the days somebody needs one; at the end picking several.
 *
 *   <VendorsTools state={state} counts={counts} />
 */
export function VendorsTools({
  state,
  counts,
}: StateProps & { readonly counts: VendorCounts | undefined }) {
  return (
    <Stack gap={2.5}>
      <ListTools
        search={vendorSearch(state)}
        trailing={<PickSeveral state={state} isPhone={false} />}
        testID="vendors-tools"
      >
        <WorkPicker state={state} counts={counts} />
        <StatusPicker state={state} />
        <DaysPicker state={state} />
      </ListTools>
      <DaysError state={state} />
    </Stack>
  );
}
