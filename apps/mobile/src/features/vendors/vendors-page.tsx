import type { ReactNode } from "react";

import {
  useVendorCounts,
  useVendors,
  useVendorWork,
  type CursorListResult,
} from "@ampm/api-client";
import type { VendorCounts, VendorListItem } from "@ampm/core";
import { EmptyState, LoadMore, Screen, ScreenHeader, Stack, Text, useLayoutAt } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import { useVendorsState, type VendorsState } from "./use-vendors-state";
import { VendorBulkBar } from "./vendor-bulk-bar";
import { vendorFilterCount, vendorsQuery } from "./vendor-filters";
import { VendorsPageTable } from "./vendors-page-table";
import { VendorsParts } from "./vendors-parts";
import { VendorsStates } from "./vendors-states";
import { vendorSearch, VendorsTools } from "./vendors-tools";
import { vendorHref, VENDORS_OFF, vendorsNote } from "./vendors.format";

interface TopProps {
  readonly state: VendorsState;
  readonly counts: VendorCounts | undefined;
}

function VendorsTop({ state, counts }: TopProps) {
  const link = usePageLink();
  const { isOff, canCreate } = useVendorPermissions();
  if (isOff) return <ScreenHeader title="All vendors" />;
  return (
    <TeamListHeader
      title="All vendors"
      subtitle={vendorsNote(counts)}
      search={vendorSearch(state)}
      add={
        canCreate
          ? { label: "Add a vendor", press: link("/vendors/new"), testID: "vendors-add" }
          : undefined
      }
    />
  );
}

/** How much of the list is here, while there is more of it: "50 of 86 shown". */
function ShownNote({
  shown,
  total,
}: {
  readonly shown: number;
  readonly total?: number | undefined;
}) {
  if (total === undefined || total <= shown) return null;
  return <Text tone="muted" className="text-sm">{`${shown} of ${total} shown`}</Text>;
}

interface BodyProps extends TopProps {
  readonly vendors: CursorListResult<VendorListItem>;
}

function VendorsBody({ state, counts, vendors }: BodyProps) {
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
  const listed = state.categoryId
    ? counts?.categories.find((one) => one.categoryId === state.categoryId)?.count
    : counts?.total;
  // A phone puts papers first, so its list waits to know them rather than jump down under a finger.
  const isWaiting = !isWide && isWhole && isPending && work.size === 0;
  return (
    <VendorsStates vendors={isWaiting ? { ...vendors, isPending: true } : vendors} state={state}>
      {!isWide && isWhole ? <VendorsParts {...list} /> : <VendorsPageTable {...list} />}
      <LoadMore
        hasMore={vendors.hasMore}
        loading={vendors.isLoadingMore}
        failed={vendors.loadMoreError}
        onLoadMore={vendors.loadMore}
        fullWidth={!isWide}
        testID="vendors-load-more"
      />
      {vendors.hasMore ? <ShownNote shown={vendors.items.length} total={listed} /> : null}
    </VendorsStates>
  );
}

/**
 * AMPM's vendors, by name (AVendorList): the search, what they do as chips, then a table that says at each what it does
 * for AMPM and when it next works. A phone has those whose papers need a look first, then everyone.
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
          <VendorsTools state={state} counts={counts} hasSearch={isWide} />
          {state.picked ? (
            <VendorBulkBar
              picked={state.picked}
              shown={vendors.items}
              onPick={state.setPicked}
              onDone={state.stopPicking}
            />
          ) : null}
          <VendorsBody state={state} counts={counts} vendors={vendors} />
        </Stack>
      )}
    </Screen>
  );
}
