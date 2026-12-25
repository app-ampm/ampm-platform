import type { ReactNode } from "react";

import { useVendorCounts, useVendors, useVendorWork } from "@ampm/api-client";
import { EmptyState, LoadMore, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import { useVendorsState } from "./use-vendors-state";
import { vendorsQuery } from "./vendor-filters";
import { VendorsHeader } from "./vendors-header";
import { VendorsRows } from "./vendors-rows";
import { VendorsStates, type VendorsStatesProps } from "./vendors-states";
import { VendorsTable } from "./vendors-table";
import { VendorsToolbar } from "./vendors-toolbar";
import { vendorHref, VENDORS_OFF } from "./vendors.format";

function VendorsBody({ vendors, state }: Omit<VendorsStatesProps, "children">) {
  const isTable = useLayoutAt("md");
  const { canReadWork } = useVendorPermissions();
  const { work } = useVendorWork(
    vendors.items.map(({ id }) => id),
    { enabled: canReadWork },
  );
  const link = usePageLink();
  const List = isTable ? VendorsTable : VendorsRows;
  return (
    <VendorsStates vendors={vendors} state={state}>
      <Stack gap={4.5}>
        <List
          vendors={vendors.items}
          linkTo={(vendorId) => link(vendorHref(vendorId))}
          work={canReadWork ? work : undefined}
          picking={
            state.picked ? { picked: state.picked, onToggle: state.togglePicked } : undefined
          }
        />
        <LoadMore
          hasMore={vendors.hasMore}
          loading={vendors.isLoadingMore}
          failed={vendors.loadMoreError}
          onLoadMore={vendors.loadMore}
          testID="vendors-load-more"
        />
      </Stack>
    </VendorsStates>
  );
}

/**
 * The vendors before the team's new look (Admin-Vendors, D-329): a table from 768 and rows on a phone, under chips for
 * what they do. It goes with the switch.
 *
 *   <VendorsOldPage tabBar={<AppTabBar />} />
 */
export function VendorsOldPage({ tabBar }: { readonly tabBar?: ReactNode }) {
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
