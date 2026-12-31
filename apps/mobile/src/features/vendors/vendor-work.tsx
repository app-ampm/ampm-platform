import { useVendorClientView, useVendorPortfolio } from "@ampm/api-client";
import type { VendorClientView, VendorProfile } from "@ampm/core";
import { Button, Grid, PhotoPanel, Section, Skeleton, Text, useLayoutAt } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { rightsClearedForClients } from "@/features/hotels-admin/media.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { PartPermission } from "./use-vendor-permissions";
import { vendorPhotosHref } from "./vendors.format";

/** Three beside each other from a tablet up; two and two on a phone (AVendorEdit, AmVendorEdit). */
const SHOWN = { wide: 3, phone: 4 } as const;
const FRAME = "h-28 w-full overflow-hidden rounded-md md:h-36";

export interface VendorWorkProps {
  readonly vendor: Pick<VendorProfile, "id" | "name" | "primaryCategory">;
  readonly photos: PartPermission;
}

/** The way to all of them, or to the first, for whoever keeps or reads them. */
function PhotosLink({ vendor, photos }: VendorWorkProps) {
  const link = usePageLink();
  const { items, isPending } = useVendorPortfolio(vendor.id, { enabled: photos.canRead });
  if (!photos.canRead) return null;
  return (
    <Button
      variant="link"
      size="sm"
      {...link(vendorPhotosHref(vendor.id))}
      testID="vendor-photos-link"
    >
      {photos.canWrite && !isPending && items.length === 0 ? "Add photographs" : "All photographs"}
    </Button>
  );
}

/** How many pictures families see, and how many wait for a yes. */
function PhotosLine({ vendor, photos, shown }: VendorWorkProps & { readonly shown: number }) {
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
    <Text tone="muted" className="text-sm">
      {[families, owed].filter(Boolean).join(". ")}
    </Text>
  );
}

function Pictures({ vendor, view }: Pick<VendorWorkProps, "vendor"> & { view: VendorClientView }) {
  const isWide = useLayoutAt("md");
  const pictures = view.gallery.slice(0, isWide ? SHOWN.wide : SHOWN.phone);
  if (pictures.length === 0) {
    return <PhotoPanel name={vendor.name} className={FRAME} />;
  }
  return (
    <Grid columns={{ base: 2, md: SHOWN.wide }} gap={2.5}>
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
 * The first pictures of a vendor's work that a family may see (AVendorEdit), or a panel with its name; and the way to
 * all of them for whoever keeps or reads them. A failure to read them leaves the rest of the page alone.
 *
 *   <VendorWork vendor={vendor} photos={photos} />
 */
export function VendorWork({ vendor, photos }: VendorWorkProps) {
  const view = useVendorClientView(vendor.id);
  return (
    <Section
      title="Photographs"
      trailing={<PhotosLink vendor={vendor} photos={photos} />}
      testID="vendor-work"
    >
      {view.isPending ? <Skeleton className={FRAME} /> : null}
      {view.data ? (
        <>
          <Pictures vendor={vendor} view={view.data} />
          <PhotosLine vendor={vendor} photos={photos} shown={view.data.gallery.length} />
        </>
      ) : null}
    </Section>
  );
}
