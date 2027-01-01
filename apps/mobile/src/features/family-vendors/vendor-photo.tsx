import { View } from "react-native";

import type { ClientVendorOption } from "@ampm/core";
import { cn, Text } from "@ampm/ui";

import { VendorCover } from "@/features/vendors/vendor-cover";

export interface VendorPhotoProps {
  readonly option: ClientVendorOption;
  /** Says over it that AMPM would choose this one, while there is a choice. */
  readonly showsPick?: boolean | undefined;
  /** The height, and the corners where no card around it has them: `h-48`. It is as wide as what holds it. */
  readonly className: string;
}

/** A vendor's first picture, or a panel with its name, with AMPM's pick marked on it (AVendors2). */
export function VendorPhoto({ option, showsPick = false, className }: VendorPhotoProps) {
  const { vendor, category, isPick } = option;
  return (
    <View>
      <VendorCover
        vendor={{ name: vendor.name, coverUrl: vendor.coverUrl, primaryCategory: category }}
        className={cn("w-full", className)}
      />
      {showsPick && isPick ? (
        // Over the picture's corner, as the board has it: it says something of the vendor, not of the photo.
        <View className="on-ivory absolute left-3.5 top-3.5 rounded-xs bg-surface px-3 py-1">
          <Text weight="semibold" tone="primary" className="text-xs" testID={`pick-${option.id}`}>
            Our pick
          </Text>
        </View>
      ) : null}
    </View>
  );
}
