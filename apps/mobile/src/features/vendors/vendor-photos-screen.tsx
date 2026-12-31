import type { ReactNode } from "react";

import {
  useAddVendorMedia,
  useDeleteVendorMedia,
  useUpdateVendorMedia,
  useVendorPortfolio,
} from "@ampm/api-client";
import type { VendorMediaItem, VendorMediaVisibility, VendorProfile } from "@ampm/core";
import {
  Button,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
  Text,
} from "@ampm/ui";

import { AddMediaSheet } from "@/features/hotels-admin/add-media-sheet";
import { DeleteMediaConfirm } from "@/features/hotels-admin/delete-media-confirm";
import { MediaEditSheet } from "@/features/hotels-admin/media-edit-sheet";
import { MediaList } from "@/features/hotels-admin/media-list";
import { MediaLoading } from "@/features/hotels-admin/media-loading";
import type { VisibilityChoices } from "@/features/hotels-admin/media.format";
import { useMediaManager, type MediaManager } from "@/features/hotels-admin/use-media-manager";
import { useBackTo } from "@/navigation/use-back-to";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorFrame } from "./vendor-frame";
import { vendorHref } from "./vendors.format";

/** Never everyone: AMPM's website has no vendors. */
const WHO_SEES: VisibilityChoices<VendorMediaVisibility> = ["internal", "client", "demo"];

interface PhotosProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  readonly canWrite: boolean;
  readonly manager: MediaManager<VendorMediaItem>;
}

function Photos({ vendor, canWrite, manager }: PhotosProps) {
  const portfolio = useVendorPortfolio(vendor.id);
  if (portfolio.isPending) return <MediaLoading />;
  if (portfolio.isError) {
    return <QueryErrorState error={portfolio.error} onRetry={portfolio.refetch} />;
  }
  if (portfolio.items.length === 0) {
    return (
      <EmptyState
        title="No photos yet"
        description={
          canWrite
            ? "Add photos and videos of their work. Until then, families see their name on a plain panel."
            : "The Vendor Coordinator adds them. Until then, families see their name on a plain panel."
        }
        testID="vendor-photos-empty"
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Text tone="muted">
        Families see one once AMPM may use it and it is set to Clients. The first one added comes
        first.
      </Text>
      <MediaList
        items={portfolio.items}
        onEdit={canWrite ? manager.startEdit : undefined}
        onDelete={canWrite ? manager.startDelete : undefined}
      />
      <LoadMore
        hasMore={portfolio.hasMore}
        loading={portfolio.isLoadingMore}
        failed={portfolio.loadMoreError}
        onLoadMore={portfolio.loadMore}
      />
    </Stack>
  );
}

interface AddVendorPhotoProps {
  readonly vendorId: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The add sheet with an upload of its own, so one still on its way never holds up the next. */
function AddVendorPhoto({ vendorId, open, onClose }: AddVendorPhotoProps) {
  const add = useAddVendorMedia(vendorId);
  return <AddMediaSheet add={add} visibilities={WHO_SEES} open={open} onClose={onClose} />;
}

/** The three sheets of whoever keeps the photos. */
function PhotoSheets({ vendor, manager }: Omit<PhotosProps, "canWrite">) {
  const update = useUpdateVendorMedia(vendor.id);
  return (
    <>
      <AddVendorPhoto
        key={manager.addSession}
        vendorId={vendor.id}
        open={manager.isAdding}
        onClose={manager.closeAdd}
      />
      <MediaEditSheet
        media={manager.editing}
        update={update}
        visibilities={WHO_SEES}
        onClose={manager.closeEdit}
      />
      <DeleteMediaConfirm
        manager={manager}
        description={`It leaves ${vendor.name}, and families no longer see it.`}
      />
    </>
  );
}

interface PhotosHeaderProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  /** Left out for someone who only looks at them. */
  readonly onAdd: (() => void) | undefined;
}

function PhotosHeader({ vendor, onAdd }: PhotosHeaderProps) {
  const back = useBackTo(vendorHref(vendor.id));
  return (
    <ScreenHeader
      title="Photos of their work"
      subtitle={vendor.name}
      onBack={back}
      backLabel="Back to the vendor"
      actions={
        onAdd ? (
          <Button variant="primary" size="sm" icon="plus" onPress={onAdd} testID="media-add">
            Add a photo or video
          </Button>
        ) : undefined
      }
    />
  );
}

function PhotosPage({
  vendor,
  tabBar,
}: {
  readonly vendor: VendorProfile;
  readonly tabBar: ReactNode;
}) {
  const { photos } = useVendorPermissions();
  const manager = useMediaManager<VendorMediaItem>(useDeleteVendorMedia(vendor.id));
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <PhotosHeader vendor={vendor} onAdd={photos.canWrite ? manager.startAdd : undefined} />
      }
    >
      {photos.canRead ? (
        <Photos vendor={vendor} canWrite={photos.canWrite} manager={manager} />
      ) : (
        <EmptyState
          icon="lock"
          title="Not available for your role"
          description="The Vendor Coordinator keeps these. “See what families see” shows the ones they may."
          testID="vendor-photos-closed"
        />
      )}
      {/* At screen level, outside the rows-or-tiles switch, so an open sheet survives a resize. */}
      {photos.canWrite ? <PhotoSheets vendor={vendor} manager={manager} /> : null}
    </Screen>
  );
}

export interface VendorPhotosScreenProps {
  readonly vendorId: string;
  readonly tabBar?: ReactNode;
}

/**
 * Pictures and film of a vendor's work (TW-61, D-329): who sees each and whether AMPM may use it, as for a hotel's.
 * The Vendor Coordinator and the Super Admin add and change them; the Project Manager looks.
 *
 *   <VendorPhotosScreen vendorId={vendorId} tabBar={<AppTabBar />} />
 */
export function VendorPhotosScreen({ vendorId, tabBar }: VendorPhotosScreenProps) {
  return (
    <VendorFrame
      vendorId={vendorId}
      title="Photos of their work"
      home={vendorHref(vendorId)}
      backLabel="Back to the vendor"
      tabBar={tabBar}
    >
      {(vendor) => <PhotosPage vendor={vendor} tabBar={tabBar} />}
    </VendorFrame>
  );
}
