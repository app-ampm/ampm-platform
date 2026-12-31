import type { VendorListItem } from "@ampm/core";
import { PhotoPanel } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

export interface VendorCoverProps {
  readonly vendor: Pick<VendorListItem, "name" | "primaryCategory" | "coverUrl">;
  /** Size and corners: `h-11.5 w-14 rounded-lg`. */
  readonly className: string;
  /** Too small for their name: without a picture it shows the first letter. */
  readonly isSmall?: boolean | undefined;
}

/**
 * A vendor's first picture a family may see, or a plain panel with their name until there is one.
 *
 *   <VendorCover vendor={vendor} className="h-11.5 w-14 rounded-lg" />
 */
export function VendorCover({ vendor, className, isSmall = false }: VendorCoverProps) {
  return vendor.coverUrl ? (
    <MediaImage
      uri={vendor.coverUrl}
      alt={`Work by ${vendor.name}`}
      radius="none"
      className={className}
    />
  ) : (
    <PhotoPanel name={vendor.name} isSmall={isSmall} className={className} />
  );
}
