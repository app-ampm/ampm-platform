import type { ReactNode } from "react";

import { useVendorClientView } from "@ampm/api-client";
import type { VendorClientView } from "@ampm/core";
import {
  Callout,
  EmptyState,
  PhotoPanel,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Section,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { PageColumns } from "@/components/page-columns";
import { PhotoGrid } from "@/components/photo-grid";
import { VideoList } from "@/components/video-list";
import { placeLine } from "@/features/family-vendors/family-vendors.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VENDOR_NOT_FOUND, vendorHref, VENDORS_OFF } from "./vendors.format";

interface PreviewProps {
  readonly vendor: VendorClientView;
}

/** The first picture across the page, as large as the family's own page has it, or a plain panel with the name. */
function FirstPicture({ vendor: { name, gallery } }: PreviewProps) {
  const cover = gallery[0];
  const className = "aspect-video w-full overflow-hidden rounded-md";
  return cover ? (
    <MediaImage
      uri={cover.webUrl}
      alt={cover.caption ?? `Work by ${name}`}
      radius="none"
      className={className}
    />
  ) : (
    <PhotoPanel name={name} className={className} />
  );
}

/** The rest of their work, as the family's own page has it under the first picture. */
function TheirWork({ vendor: { gallery, videos, name } }: PreviewProps) {
  const rest = gallery.slice(1);
  if (rest.length === 0 && videos.length === 0) return null;
  return (
    <Section title="Their work" testID="vendor-client-work">
      {rest.length > 0 ? <PhotoGrid images={rest} fallbackAlt={`Work by ${name}`} /> : null}
      {videos.length > 0 ? <VideoList videos={videos} fallbackLabel={`A film by ${name}`} /> : null}
    </Section>
  );
}

/** Who they are, as AMPM tells the family; nothing while there are no words for them. */
function AboutThem({ vendor }: PreviewProps) {
  const { id, name, description, baseCity, serviceArea } = vendor;
  const place = placeLine({ id, name, description, baseCity, serviceArea, coverUrl: null });
  if (!description && !place) return null;
  return (
    <Section title="About them" testID="vendor-client-about">
      {description ? <Text>{description}</Text> : null}
      {place ? <Text className="text-md">{place}</Text> : null}
    </Section>
  );
}

/** Says over the page that it is the family's, and what a family never reads. */
function PreviewNotice({ vendor }: PreviewProps) {
  const hasWork = vendor.gallery.length + vendor.videos.length > 0;
  return (
    <Callout kind="info" title="This is all a family sees of them" testID="vendor-preview-notice">
      {hasWork
        ? "Never a phone number, a price, your notes or your rating. A family sees them once you offer them for its wedding."
        : "There are no pictures it may see yet, so it sees their name on a plain panel. Never a phone number, a price, your notes or your rating."}
    </Callout>
  );
}

/** What a family is shown, under a notice that says so. */
function Preview({ vendor }: PreviewProps) {
  return (
    <Stack gap={8}>
      <PreviewNotice vendor={vendor} />
      <PageColumns
        main={
          <>
            <FirstPicture vendor={vendor} />
            <TheirWork vendor={vendor} />
          </>
        }
        side={<AboutThem vendor={vendor} />}
      />
    </Stack>
  );
}

const LOADING = (
  <Stack gap={8} testID="vendor-preview-loading">
    <Skeleton className="h-20 w-full rounded-md" />
    <Skeleton className="h-64 w-full rounded-md" />
  </Stack>
);

export interface VendorPreviewScreenProps {
  readonly vendorId: string;
  readonly tabBar?: ReactNode;
}

/**
 * "See it as a family" of a vendor (TW-61, D-329): the vendor laid out as the family's own page has one (AVendorOffer),
 * in the client's own model, from the route that builds it for a family, so nothing the team keeps can show here by
 * mistake. What an offer adds to that page, the work and the price, is seen on the wedding.
 *
 *   <VendorPreviewScreen vendorId={vendorId} tabBar={<AppTabBar />} />
 */
export function VendorPreviewScreen({ vendorId, tabBar }: VendorPreviewScreenProps) {
  const goToSignIn = useGoToSignIn();
  const view = useVendorClientView(vendorId);
  const { isOff } = useVendorPermissions();
  const onBack = useBackTo(vendorHref(vendorId));
  const vendor = isOff ? undefined : view.data;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size={vendor ? "display" : "title"}
          title={vendor?.name ?? "What families see"}
          subtitle={vendor ? `${vendor.categories.join(", ")}.` : undefined}
          onBack={onBack}
          backLabel="The vendor"
        />
      }
    >
      {isOff ? (
        <EmptyState {...VENDORS_OFF} testID="vendors-off" />
      ) : vendor ? (
        <Preview vendor={vendor} />
      ) : view.isError ? (
        <QueryErrorState
          error={view.error}
          onRetry={() => void view.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to open this vendor" }}
          notFound={VENDOR_NOT_FOUND}
        />
      ) : (
        LOADING
      )}
    </Screen>
  );
}
