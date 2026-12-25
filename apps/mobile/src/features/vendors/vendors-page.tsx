import type { ReactNode } from "react";

import {
  useVendorCategories,
  useVendorCounts,
  useVendors,
  useVendorWork,
  type CursorListResult,
} from "@ampm/api-client";
import type { VendorCounts, VendorListItem } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  Screen,
  ScreenHeader,
  ScrollRow,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import { useVendorsState, type VendorsState } from "./use-vendors-state";
import { VendorBulkBar } from "./vendor-bulk-bar";
import { VendorCategoryChips } from "./vendor-category-chips";
import { vendorFilterCount, vendorsQuery } from "./vendor-filters";
import { VendorsPageTable } from "./vendors-page-table";
import { VendorsPhoneList } from "./vendors-phone-list";
import { VendorsStates } from "./vendors-states";
import {
  vendorSearch,
  VendorsFiltersButton,
  VendorsPhoneFilters,
  VendorsTools,
} from "./vendors-tools";
import { vendorHref, VENDORS_OFF, vendorsTitle } from "./vendors.format";

interface TopProps {
  readonly state: VendorsState;
  readonly counts: VendorCounts | undefined;
}

/** A phone's way to one kind of work: a chip each, with how many do it. */
function WorkChips({ state, counts }: TopProps) {
  const categories = useVendorCategories().data?.items ?? [];
  return (
    <ScrollRow
      bleeds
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
  );
}

function VendorsTop({ state, counts }: TopProps) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const { isOff, canCreate } = useVendorPermissions();
  if (isOff) return <ScreenHeader title="Vendors" />;
  return (
    <Stack gap={4}>
      <TeamListHeader
        title={vendorsTitle(counts)}
        subtitle="Clients never see this list, or anyone’s phone number."
        search={vendorSearch(state)}
        add={
          canCreate
            ? { label: "Add a vendor", press: link("/vendors/new"), testID: "vendors-add" }
            : undefined
        }
        actions={isWide ? undefined : <VendorsFiltersButton state={state} />}
      />
      {isWide ? null : <WorkChips state={state} counts={counts} />}
    </Stack>
  );
}

interface BodyProps {
  readonly state: VendorsState;
  readonly vendors: CursorListResult<VendorListItem>;
}

function VendorsBody({ state, vendors }: BodyProps) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const { canReadWork } = useVendorPermissions();
  const { work, isPending } = useVendorWork(
    vendors.items.map(({ id }) => id),
    { enabled: canReadWork },
  );
  const isWhole =
    state.search === "" && state.categoryId === null && vendorFilterCount(state.filters) === 0;
  const list = {
    vendors: vendors.items,
    linkTo: (vendorId: string) => link(vendorHref(vendorId)),
    work: canReadWork ? work : undefined,
    picking: state.picked ? { picked: state.picked, onToggle: state.togglePicked } : undefined,
  };
  // A phone puts papers first, so its list waits to know them rather than jump down under a finger.
  const isWaiting = !isWide && isWhole && isPending && work.size === 0;
  return (
    <VendorsStates vendors={isWaiting ? { ...vendors, isPending: true } : vendors} state={state}>
      {isWide ? <VendorsPageTable {...list} /> : <VendorsPhoneList {...list} isWhole={isWhole} />}
      <LoadMore
        hasMore={vendors.hasMore}
        loading={vendors.isLoadingMore}
        failed={vendors.loadMoreError}
        onLoadMore={vendors.loadMore}
        fullWidth={!isWide}
        testID="vendors-load-more"
      />
    </VendorsStates>
  );
}

/**
 * The vendors in the team's new look (D-361), by name: at a desk one row of tools over a table, on a phone those whose
 * papers need a look, then everyone.
 *
 *   <VendorsPage tabBar={<AppTabBar />} />
 */
export function VendorsPage({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isWide = useLayoutAt("md");
  const state = useVendorsState();
  const { isOff } = useVendorPermissions();
  const query = vendorsQuery(state.filters, state.search);
  const counts = useVendorCounts(query).data;
  const vendors = useVendors(
    { ...query, ...(state.categoryId ? { categoryId: state.categoryId } : {}) },
    { keepPreviousData: true },
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={<VendorsTop state={state} counts={counts} />}>
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : (
        <Stack gap={5}>
          {isWide ? (
            <VendorsTools state={state} counts={counts} />
          ) : (
            <VendorsPhoneFilters state={state} />
          )}
          {state.picked ? (
            <VendorBulkBar
              picked={state.picked}
              shown={vendors.items}
              onPick={state.setPicked}
              onDone={state.stopPicking}
            />
          ) : null}
          <VendorsBody state={state} vendors={vendors} />
        </Stack>
      )}
    </Screen>
  );
}
