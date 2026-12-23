import type { ReactNode } from "react";

import { useMe, useWeddingVendors } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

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

/** One of the wedding's vendors, looked for among them. */
function OptionBody({ wedding, optionId }: OptionBodyProps) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const vendors = useWeddingVendors(wedding.id, { enabled: canOpen });
  const goToSignIn = useGoToSignIn();
  const option = vendors.data?.items.find(({ id }) => id === optionId);
  if (vendors.data && option) {
    return <OptionPage wedding={wedding} option={option} approvers={vendors.data.approvers} />;
  }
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

export interface VendorOptionScreenProps {
  readonly projectId: string;
  readonly optionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One vendor AMPM offers a wedding (TW-38, D-330): what it is for and would do, what the family said, whether it is
 * free, who to ring, and what can be done about where it stands. Its quotes and its contract join with their slices
 * (4d, 4f). One that is not this person's, or that does not exist, reads the same.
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
      backLabel="Back to the vendors"
      signIn={SIGN_IN}
      notFound={OPTION_NOT_FOUND}
      tabBar={tabBar}
      testID="vendor-option"
    >
      {(wedding) => <OptionBody wedding={wedding} optionId={optionId} />}
    </WeddingPartScreen>
  );
}
