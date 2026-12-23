import type { ReactNode } from "react";

import {
  useVendorCounts,
  useVendors,
  useVendorWork,
  type CursorListResult,
} from "@ampm/api-client";
import type { VendorListItem } from "@ampm/core";
import { EmptyState, LoadMore, QueryErrorState, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import { useVendorsState, type VendorsState } from "./use-vendors-state";
import { NO_VENDOR_FILTERS, vendorFilterCount, vendorsQuery } from "./vendor-filters";
import { VendorsHeader } from "./vendors-header";
import { VendorsRows } from "./vendors-rows";
import { VendorsTable } from "./vendors-table";
import { VendorsToolbar } from "./vendors-toolbar";
import { vendorHref, VENDORS_OFF } from "./vendors.format";

interface BodyProps {
  readonly vendors: CursorListResult<VendorListItem>;
  readonly state: VendorsState;
}

/** Nothing to list: nobody matches, or no vendor yet, with the way to the first. */
function VendorsEmpty({ state }: Pick<BodyProps, "state">) {
  const link = usePageLink();
  const { canCreate } = useVendorPermissions();
  const hasFilters = vendorFilterCount(state.filters) > 0;
  if (state.search !== "" || state.categoryId !== null || hasFilters) {
    return (
      <EmptyState
        reason="noMatch"
        title="No vendors match"
        description="Try part of a name, another city, or fewer filters."
        action={
          hasFilters
            ? { label: "Clear filters", onPress: () => state.setFilters(NO_VENDOR_FILTERS) }
            : undefined
        }
        testID="vendors-none-match"
      />
    );
  }
  return (
    <EmptyState
      icon="truck"
      title="No vendors yet"
      description={
        canCreate
          ? "Add the photographers, caterers and artists AMPM works with."
          : "They show here once the Vendor Coordinator adds them."
      }
      action={
        canCreate
          ? { label: "Add a vendor", variant: "primary", ...link("/vendors/new") }
          : undefined
      }
      testID="vendors-none-yet"
    />
  );
}

function VendorsBody({ vendors, state }: BodyProps) {
  const isTable = useLayoutAt("md");
  const { canReadWork } = useVendorPermissions();
  const work = useVendorWork(
    vendors.items.map(({ id }) => id),
    { enabled: canReadWork },
  );
  const link = usePageLink();
  const goToSignIn = useGoToSignIn();
  if (vendors.isPending) return <TableLoading testID="vendors-loading" />;
  if (vendors.isError) {
    return (
      <QueryErrorState
        error={vendors.error}
        onRetry={vendors.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view the vendors" }}
      />
    );
  }
  if (vendors.items.length === 0) return <VendorsEmpty state={state} />;
  const List = isTable ? VendorsTable : VendorsRows;
  return (
    <Stack gap={4.5}>
      <List
        vendors={vendors.items}
        linkTo={(vendorId) => link(vendorHref(vendorId))}
        work={canReadWork ? work : undefined}
        picking={state.picked ? { picked: state.picked, onToggle: state.togglePicked } : undefined}
      />
      <LoadMore
        hasMore={vendors.hasMore}
        loading={vendors.isLoadingMore}
        failed={vendors.loadMoreError}
        onLoadMore={vendors.loadMore}
        testID="vendors-load-more"
      />
    </Stack>
  );
}

/**
 * TW-60, AMPM's vendors by name (Admin-Vendors, D-329): a table from 768 and rows on a phone, narrowed by what they
 * do, where AMPM stands with them and the days somebody needs one. The Vendor Coordinator and the Super Admin add
 * them, and change where AMPM stands with many at once. The server answers that there is nothing here while
 * weddings are switched off.
 *
 *   <VendorsListScreen tabBar={<AppTabBar />} />
 */
export function VendorsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const state = useVendorsState();
  const { isOff } = useVendorPermissions();
  const query = vendorsQuery(state.filters, state.search);
  const counts = useVendorCounts(query).data;
  const vendors = useVendors(
    { ...query, ...(state.categoryId ? { categoryId: state.categoryId } : {}) },
    { keepPreviousData: true },
  );
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<VendorsHeader counts={counts} onSearch={state.setSearch} />}
    >
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : (
        <Stack gap={4.5}>
          <VendorsToolbar state={state} counts={counts} shown={vendors.items} />
          <VendorsBody vendors={vendors} state={state} />
        </Stack>
      )}
    </Screen>
  );
}
