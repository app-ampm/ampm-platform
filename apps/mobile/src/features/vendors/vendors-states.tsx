import type { ReactNode } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { VendorListItem } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import type { VendorsState } from "./use-vendors-state";
import { NO_VENDOR_FILTERS, vendorFilterCount } from "./vendor-filters";

export interface VendorsStatesProps {
  readonly vendors: CursorListResult<VendorListItem>;
  readonly state: VendorsState;
  readonly children: ReactNode;
}

/** Nothing to list: nobody matches, or no vendor yet, with the way to the first. */
function VendorsEmpty({ state }: Pick<VendorsStatesProps, "state">) {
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

/** The vendors once they are here: until then loading, an error, or why there are none. */
export function VendorsStates({ vendors, state, children }: VendorsStatesProps) {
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
  return vendors.items.length === 0 ? <VendorsEmpty state={state} /> : children;
}
