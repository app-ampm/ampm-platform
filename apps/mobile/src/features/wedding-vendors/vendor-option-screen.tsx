import type { ReactNode } from "react";

import { useMe, useWeddingVendors } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingVendorsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { OptionPage } from "./option-page";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { OPTION_NOT_FOUND } from "./vendor-options.format";

const SIGN_IN = "Sign in to view this vendor";

interface OptionBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly optionId: string;
}

/** What stands in for a vendor: it is on its way, did not come, or is not one of this wedding's. */
function WithoutOption({ wedding }: Pick<OptionBodyProps, "wedding">) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const vendors = useWeddingVendors(wedding.id, { enabled: canOpen });
  const goToSignIn = useGoToSignIn();
  if (vendors.isError && !vendors.data) {
    return (
      <QueryErrorState
        error={vendors.error}
        onRetry={() => void vendors.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
        notFound={OPTION_NOT_FOUND}
      />
    );
  }
  if (!isKnown || (canOpen && vendors.isPending)) return <PartLoading testID="option-loading" />;
  return <EmptyState icon="truck" {...OPTION_NOT_FOUND} testID="option-none" />;
}

/** One of the wedding's vendors, looked for among them. */
function OptionBody({ wedding, optionId }: OptionBodyProps) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const { data } = useWeddingVendors(wedding.id, { enabled: canOpen });
  const option = data?.items.find(({ id }) => id === optionId);
  if (data && option) {
    const { items: options, approvers } = data;
    return <OptionPage {...{ wedding, option, options, approvers }} />;
  }
  return (
    <>
      <WeddingHead wedding={wedding} section="vendors" record="Vendor" />
      <WithoutOption wedding={wedding} />
    </>
  );
}

export interface VendorOptionScreenProps {
  readonly projectId: string;
  readonly optionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One vendor AMPM offers a wedding (TW-38, D-330): what it is for and would do, what the family said, whether it is
 * free, who to ring, and what can be done about where it stands; what it asks AMPM and what the family pays for it
 * (TW-39, TW-62, D-332); and, once it is chosen, what it brings and AMPM's papers with it (TW-63, D-335). One that is
 * not this person's, or that does not exist, reads the same.
 *
 *   <VendorOptionScreen projectId={projectId} optionId={optionId} tabBar={<AppTabBar />} />
 */
export function VendorOptionScreen({ projectId, optionId, tabBar }: VendorOptionScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="vendors"
      title="Vendor"
      home={weddingVendorsHref(projectId)}
      backLabel="Vendors"
      signIn={SIGN_IN}
      notFound={OPTION_NOT_FOUND}
      tabBar={tabBar}
      hasOwnHead
      testID="vendor-option"
    >
      {(wedding) => <OptionBody wedding={wedding} optionId={optionId} />}
    </WeddingPartScreen>
  );
}
