import { useVendorClientView, useVendorPortfolio } from "@ampm/api-client";
import type { VendorClientView, VendorProfile } from "@ampm/core";
import { Button, Grid, PhotoPlaceholder, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { rightsClearedForClients } from "@/features/hotels-admin/media.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { PartPermission } from "./use-vendor-permissions";
import { vendorPhotosHref, vendorScene } from "./vendors.format";

const SHOWN = 4;
const FRAME = "h-28 w-full rounded-2xl md:h-36";

export interface VendorWorkProps {
  readonly vendor: Pick<VendorProfile, "id" | "name" | "primaryCategory">;
  readonly photos: PartPermission;
}

/** How many pictures families see, and how many wait for a yes. */
function PhotosLine({ vendor, photos, shown }: VendorWorkProps & { readonly shown: number }) {
  const link = usePageLink();
  const { items, hasMore } = useVendorPortfolio(vendor.id, { enabled: photos.canRead });
  const waiting = items.filter((item) => !rightsClearedForClients(item.rightsStatus)).length;
  const families =
    shown === 0
      ? "Families see no pictures of their work yet"
      : `Families see ${shown === 1 ? "1 picture" : `${shown} pictures`} of their work`;
  const owed =
    waiting === 0
      ? null
      : waiting === 1 && !hasMore
        ? "1 more still needs a yes"
        : `${waiting}${hasMore ? "+" : ""} more still need a yes`;
  return (
    <Row gap={3} justify="between" wrap>
      <Text tone="muted" className="min-w-48 flex-1 text-md">
        {[families, owed].filter(Boolean).join(". ")}
      </Text>
      {photos.canRead ? (
        <Button
          variant="secondary"
          size="sm"
          icon="image"
          {...link(vendorPhotosHref(vendor.id))}
          testID="vendor-photos-link"
        >
          {photos.canWrite && items.length === 0 ? "Add photos" : "All photos"}
        </Button>
      ) : null}
    </Row>
  );
}

function Pictures({ vendor, view }: Pick<VendorWorkProps, "vendor"> & { view: VendorClientView }) {
  const pictures = view.gallery.slice(0, SHOWN);
  if (pictures.length === 0) {
    return <PhotoPlaceholder scene={vendorScene(vendor.primaryCategory.name)} className={FRAME} />;
  }
  return (
    <Grid columns={{ base: 2, md: SHOWN }} gap={2.5}>
      {pictures.map(({ id, caption, thumbnailUrl }) => (
        <MediaImage
          key={id}
          uri={thumbnailUrl}
          alt={caption ?? `Work by ${vendor.name}`}
          radius="none"
          className={FRAME}
        />
      ))}
    </Grid>
  );
}

/**
 * The first pictures of a vendor's work that a family may see (Admin-Vendor), or the drawing of what it does; and the
 * way to all of them for whoever keeps or reads them. A failure to read them leaves the rest of the page alone.
 *
 *   <VendorWork vendor={vendor} photos={photos} />
 */
export function VendorWork({ vendor, photos }: VendorWorkProps) {
  const view = useVendorClientView(vendor.id);
  return (
    <Stack gap={2.5} testID="vendor-work">
      {view.isPending ? (
        <Skeleton className={FRAME} />
      ) : view.data ? (
        <Pictures vendor={vendor} view={view.data} />
      ) : null}
      {view.data ? (
        <PhotosLine vendor={vendor} photos={photos} shown={view.data.gallery.length} />
      ) : null}
    </Stack>
  );
}
