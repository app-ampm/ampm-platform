import { View } from "react-native";

import type { ClientVendorOption } from "@ampm/core";
import { Card, Stack, Text } from "@ampm/ui";

import { placeLine } from "./family-vendors.format";
import { VendorPhoto } from "./vendor-photo";

/**
 * Who a vendor is and what they would do for this wedding, as AMPM tells the family (CP-27). Never who to ring.
 *
 *   <VendorAbout option={offer.option} />
 */
export function VendorAbout({ option }: { readonly option: ClientVendorOption }) {
  const { vendor, scopeText, standing } = option;
  const place = placeLine(option.vendor);
  return (
    <Card
      tone="paper"
      padding="none"
      className="overflow-hidden rounded-xl md:rounded-3xl"
      testID="vendor-about"
    >
      <VendorPhoto option={option} showsPick={standing === "open"} className="h-52 md:h-80" />
      <View className="gap-4 p-4.5 md:p-7">
        {vendor.description ? <Text>{vendor.description}</Text> : null}
        <Stack gap={1}>
          <Text variant="label">For your wedding</Text>
          <Text>{scopeText}</Text>
        </Stack>
        {place ? <Text tone="muted">{place}</Text> : null}
      </View>
    </Card>
  );
}
