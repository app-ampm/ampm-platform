import type { VendorListItem } from "@ampm/core";
import { PhotoPlaceholder } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { vendorScene } from "./vendors.format";

export interface VendorCoverProps {
  readonly vendor: Pick<VendorListItem, "name" | "primaryCategory" | "coverUrl">;
  /** Size and corners: `h-11.5 w-14 rounded-lg`. */
  readonly className: string;
}

/**
 * A vendor's first picture a family may see, or the drawing for what it does until there is one.
 *
 *   <VendorCover vendor={vendor} className="h-11.5 w-14 rounded-lg" />
 */
export function VendorCover({ vendor, className }: VendorCoverProps) {
  return vendor.coverUrl ? (
    <MediaImage
      uri={vendor.coverUrl}
      alt={`Work by ${vendor.name}`}
      radius="none"
      className={className}
    />
  ) : (
    <PhotoPlaceholder scene={vendorScene(vendor.primaryCategory.name)} className={className} />
  );
}
