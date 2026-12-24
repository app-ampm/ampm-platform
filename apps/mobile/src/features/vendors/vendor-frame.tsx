import type { ReactNode } from "react";
import type { Href } from "expo-router";

import { useMe, useVendor } from "@ampm/api-client";
import type { VendorProfile } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VENDOR_NOT_FOUND, VENDORS_OFF } from "./vendors.format";

export interface VendorFrameProps {
  readonly vendorId: string;
  /** What kind of page it is, over it until the vendor is read. */
  readonly title: string;
  /** Where the way back leads when nothing is behind the page. */
  readonly home: Href;
  readonly backLabel: string;
  readonly tabBar?: ReactNode;
  /** The page, once the vendor and its reader are both known. */
  readonly children: (vendor: VendorProfile) => ReactNode;
}

/**
 * A page about one vendor until it can be drawn: loading, a failure, a vendor that is not there, or vendors that are
 * switched off. All read under the page's own title, with the way back.
 *
 *   <VendorFrame vendorId={id} title="Vendor" home="/vendors" backLabel="Back to the vendors">
 *     {(vendor) => <VendorPage vendor={vendor} />}
 *   </VendorFrame>
 */
export function VendorFrame(props: VendorFrameProps) {
  const { vendorId, title, home, backLabel, tabBar, children } = props;
  const vendor = useVendor(vendorId);
  const isMeKnown = useMe().data !== undefined;
  const { isOff } = useVendorPermissions();
  const back = useBackTo(home);
  const goToSignIn = useGoToSignIn();
  if (vendor.data && isMeKnown && !isOff) return children(vendor.data);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title={title} onBack={back} backLabel={backLabel} />}
    >
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : vendor.isError ? (
        <QueryErrorState
          error={vendor.error}
          onRetry={() => void vendor.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to open this vendor" }}
          notFound={VENDOR_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="vendor-loading">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
