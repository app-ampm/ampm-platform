import { useVendorCategories } from "@ampm/api-client";
import type { VendorCounts, VendorListItem } from "@ampm/core";
import { Button, Row, ScrollRow, Stack } from "@ampm/ui";

import { useVendorPermissions } from "./use-vendor-permissions";
import type { VendorsState } from "./use-vendors-state";
import { VendorBulkBar } from "./vendor-bulk-bar";
import { VendorCategoryChips } from "./vendor-category-chips";
import { vendorFilterCount } from "./vendor-filters";
import { VendorsFilterRow } from "./vendors-filter-row";

export interface VendorsToolbarProps {
  readonly state: VendorsState;
  readonly counts: VendorCounts | undefined;
  readonly shown: readonly VendorListItem[];
}

const filtersLabel = (count: number): string => (count === 0 ? "Filters" : `Filters, ${count} on`);

/** The filters and picking several, as round buttons beside the chips: in sight at every width. */
function Tools({ state }: Pick<VendorsToolbarProps, "state">) {
  const { canEdit } = useVendorPermissions();
  const filterCount = vendorFilterCount(state.filters);
  const isPicking = state.picked !== null;
  return (
    <Row gap={2}>
      <Button
        variant={state.areFiltersOpen || filterCount > 0 ? "paper" : "night"}
        size="sm"
        icon="sliders"
        accessibilityLabel={filtersLabel(filterCount)}
        aria-expanded={state.areFiltersOpen}
        onPress={state.toggleFilters}
        testID="vendors-filters-toggle"
      />
      {canEdit ? (
        <Button
          variant={isPicking ? "paper" : "night"}
          size="sm"
          icon="list-checks"
          accessibilityLabel={isPicking ? "Stop picking vendors" : "Pick several vendors"}
          onPress={isPicking ? state.stopPicking : state.startPicking}
          testID="vendors-pick"
        />
      ) : null}
    </Row>
  );
}

/**
 * Over the vendors (Admin-Vendors, TW-60): what they do as chips with their counts, and beside them the filters and
 * picking several. Then the filters while they are open, and the change bar while vendors are being picked.
 *
 *   <VendorsToolbar state={state} counts={counts} shown={vendors.items} />
 */
export function VendorsToolbar({ state, counts, shown }: VendorsToolbarProps) {
  const categories = useVendorCategories().data?.items ?? [];
  return (
    <Stack gap={3}>
      <Row gap={2}>
        <ScrollRow
          className="flex-1"
          contentClassName="gap-2"
          accessibilityLabel="What they do"
          testID="vendors-categories"
        >
          <VendorCategoryChips
            categories={categories}
            counts={counts}
            categoryId={state.categoryId}
            onCategory={state.setCategoryId}
          />
        </ScrollRow>
        <Tools state={state} />
      </Row>
      {state.areFiltersOpen ? (
        <VendorsFilterRow filters={state.filters} onChange={state.setFilters} />
      ) : null}
      {state.picked ? (
        <VendorBulkBar
          picked={state.picked}
          shown={shown}
          onPick={state.setPicked}
          onDone={state.stopPicking}
        />
      ) : null}
    </Stack>
  );
}
