import type { ReactNode } from "react";

import { useVendorClientView } from "@ampm/api-client";
import type { VendorClientView } from "@ampm/core";
import {
  Callout,
  Columns,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhotoGrid } from "@/components/photo-grid";
import { VideoList } from "@/components/video-list";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorClientCard } from "./vendor-client-card";
import { VENDOR_NOT_FOUND, vendorHref, VENDORS_OFF } from "./vendors.format";

function TheirWork({ vendor }: { readonly vendor: VendorClientView }) {
  const { gallery, videos, name } = vendor;
  if (gallery.length === 0 && videos.length === 0) return null;
  return (
    <Panel title="Their work" testID="vendor-client-work">
      {gallery.length > 0 ? <PhotoGrid images={gallery} fallbackAlt={`Work by ${name}`} /> : null}
      {videos.length > 0 ? (
        <VideoList videos={videos} fallbackLabel={`A video by ${name}`} />
      ) : null}
    </Panel>
  );
}

/** What a family is shown, side by side where there is room, under a notice that says so. */
function Preview({ vendor }: { readonly vendor: VendorClientView }) {
  const hasWork = vendor.gallery.length + vendor.videos.length > 0;
  return (
    <Stack gap={4.5}>
      <Callout kind="info" title="This is all a family sees of them" testID="vendor-preview-notice">
        {hasWork
          ? "Never a phone number, a price, your notes or your rating. A family sees them once you offer them for its wedding."
          : "There are no pictures it may see yet, so it sees their name on a plain panel. Never a phone number, a price, your notes or your rating."}
      </Callout>
      <Columns ratios={[1, 1.4]} gap={4.5} align="start">
        <VendorClientCard key="card" vendor={vendor} />
        <TheirWork key="work" vendor={vendor} />
      </Columns>
    </Stack>
  );
}

export interface VendorPreviewScreenProps {
  readonly vendorId: string;
  readonly tabBar?: ReactNode;
}

/**
 * "See what families see" of a vendor (TW-61, D-329): the vendor in the client's own model, from the route that builds
 * it for a family, so nothing the team keeps can show here by mistake.
 *
 *   <VendorPreviewScreen vendorId={vendorId} tabBar={<AppTabBar />} />
 */
export function VendorPreviewScreen({ vendorId, tabBar }: VendorPreviewScreenProps) {
  const goToSignIn = useGoToSignIn();
  const view = useVendorClientView(vendorId);
  const { isOff } = useVendorPermissions();
  const onBack = useBackTo(vendorHref(vendorId));
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader title="What families see" onBack={onBack} backLabel="Back to the vendor" />
      }
    >
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : view.data ? (
        <Preview vendor={view.data} />
      ) : view.isError ? (
        <QueryErrorState
          error={view.error}
          onRetry={() => void view.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to open this vendor" }}
          notFound={VENDOR_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="vendor-preview-loading">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
