import { useVendorCategories } from "@ampm/api-client";
import { indiaDay, type VendorCounts } from "@ampm/core";
import { Button, DateRangeField, FilterChip, Select, Stack, Text } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import { useVendorPermissions } from "./use-vendor-permissions";
import type { VendorsState } from "./use-vendors-state";
import { VendorCategoryChips } from "./vendor-category-chips";
import {
  ANY_STATUS,
  NO_VENDOR_FILTERS,
  vendorDaysError,
  vendorFilterCount,
} from "./vendor-filters";
import { VENDOR_STATUS_OPTIONS } from "./vendors.format";

const ANY_DAYS = [{ key: "all", label: "Any" }] as const;

interface StateProps {
  readonly state: VendorsState;
}

/** The search over the vendors, for a phone's header and a desk's row. */
export const vendorSearch = (state: VendorsState): ListSearch => ({
  label: "Find a vendor by name or city",
  words: state.search,
  onSearch: state.setSearch,
  testID: "vendors-search",
});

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
    <Text role="alert" weight="semibold" className="text-alert" testID="vendors-days-error">
      {error}
    </Text>
  );
}

/** Picking several to change where AMPM stands with them, for whoever may. */
function PickSeveral({ state }: StateProps) {
  const { canEdit } = useVendorPermissions();
  if (!canEdit) return null;
  const isPicking = state.picked !== null;
  return (
    <Button
      variant="link"
      accessibilityLabel={isPicking ? "Stop picking vendors" : "Pick several vendors"}
      onPress={isPicking ? state.stopPicking : state.startPicking}
      testID="vendors-pick"
    >
      {isPicking ? "Stop picking" : "Pick several"}
    </Button>
  );
}

function ClearButton({ state }: StateProps) {
  if (vendorFilterCount(state.filters) === 0) return null;
  return (
    <Button
      variant="link"
      onPress={() => state.setFilters(NO_VENDOR_FILTERS)}
      testID="vendors-filter-clear"
    >
      Clear
    </Button>
  );
}

export interface VendorsToolsProps extends StateProps {
  readonly counts: VendorCounts | undefined;
  /** A phone has the search in its header. */
  readonly hasSearch: boolean;
}

/**
 * What narrows the vendors (AVendorList): the search across the page, what they do as chips, then where AMPM stands with
 * them and the days somebody needs one; at the end picking several.
 *
 *   <VendorsTools state={state} counts={counts} hasSearch />
 */
export function VendorsTools({ state, counts, hasSearch }: VendorsToolsProps) {
  const categories = useVendorCategories().data?.items ?? [];
  return (
    <Stack gap={2.5}>
      <ListTools
        search={hasSearch ? vendorSearch(state) : undefined}
        isRolling={!hasSearch}
        trailing={<PickSeveral state={state} />}
        testID="vendors-tools"
      >
        <VendorCategoryChips
          categories={categories}
          counts={counts}
          categoryId={state.categoryId}
          onCategory={state.setCategoryId}
        />
        <StatusPicker state={state} />
        <DaysPicker state={state} />
        <ClearButton state={state} />
      </ListTools>
      <DaysError state={state} />
    </Stack>
  );
}
