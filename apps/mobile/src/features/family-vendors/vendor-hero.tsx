import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ClientVendorOption } from "@ampm/core";
import { Button, PhotoHero, Text } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";
import { VendorCover } from "@/features/vendors/vendor-cover";

import { vendorAbout } from "./family-vendors.format";
import { useLargeCover } from "./use-large-cover";

export interface VendorHeroProps {
  readonly projectId: string;
  readonly option: ClientVendorOption;
  readonly onBack: () => void;
}

/**
 * The top of a vendor's page on a phone, for one with a picture of their work: it runs out into the page, with the name
 * at its foot.
 *
 *   <VendorHero projectId={wedding.id} option={offer.option} onBack={back} />
 */
export function VendorHero({ projectId, option, onBack }: VendorHeroProps) {
  const insets = useSafeAreaInsets();
  const { vendor, category } = useLargeCover(projectId, option);
  const cover = { name: vendor.name, coverUrl: vendor.coverUrl, primaryCategory: category };
  return (
    <PhotoHero
      photo={{ picture: <VendorCover vendor={cover} className="absolute inset-0 h-full w-full" /> }}
      top={
        // The status bar's height is the device's own measure.
        <View className="flex-row px-5 pt-2" style={{ marginTop: insets.top }}>
          <ClockOverPicture />
          <Button
            variant="night"
            size="sm"
            icon="arrow-left"
            accessibilityLabel="All vendors"
            onPress={onBack}
          />
        </View>
      }
      className="min-h-96"
      testID="vendor-hero"
    >
      <View className="gap-1 px-5">
        <Text variant="display" className="text-5.5xl">
          {vendor.name}
        </Text>
        <Text>{vendorAbout(option)}</Text>
      </View>
    </PhotoHero>
  );
}
