import { View } from "react-native";

import type { ClientVendorOption } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import { VendorCover } from "@/features/vendors/vendor-cover";

export interface VendorPhotoProps {
  readonly option: ClientVendorOption;
  /** Says over it that AMPM would choose this one, while there is a choice. */
  readonly showsPick?: boolean | undefined;
  /** The height: `h-48`. It is as wide as its card. */
  readonly className: string;
}

/** A vendor's first picture, or the drawing for what it does, with AMPM's pick marked on it (Portal-Vendor). */
export function VendorPhoto({ option, showsPick = false, className }: VendorPhotoProps) {
  const { vendor, category, isPick } = option;
  return (
    <View>
      <VendorCover
        vendor={{ name: vendor.name, coverUrl: vendor.coverUrl, primaryCategory: category }}
        className={`${className} w-full`}
      />
      {showsPick && isPick ? (
        // Over the picture's corner, as the board has it: it says something of the vendor, not of the photo.
        <View className="absolute left-3 top-3">
          <StatusChip label="Our pick" tone="brand" icon="star" testID={`pick-${option.id}`} />
        </View>
      ) : null}
    </View>
  );
}
