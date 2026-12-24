import { View } from "react-native";

import { Button, Card, Row, StatusChip, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { familyVendorHref } from "../own-weddings/own-wedding.format";
import { noPriceLine, priceText, standingChip, vendorPitch } from "./family-vendors.format";
import { priceOn, waitingPrice, type Offer } from "./family-works";
import { VendorPhoto } from "./vendor-photo";

export interface ChosenVendorProps {
  readonly projectId: string;
  readonly chosen: Offer;
}

/**
 * Whom the family chose for a work, and the way to their page: gold while their price still waits for a yes.
 *
 *   <ChosenVendor projectId={wedding.id} chosen={work.chosen} />
 */
export function ChosenVendor({ projectId, chosen }: ChosenVendorProps) {
  const link = usePageLink();
  const { option } = chosen;
  const price = priceOn(chosen);
  const isAsking = waitingPrice(chosen)?.approval.canDecide === true;
  return (
    <Card
      tone="paper"
      padding="none"
      className="overflow-hidden rounded-xl md:rounded-3xl"
      testID="vendor-chosen"
    >
      <VendorPhoto option={option} className="h-48" />
      <View className="gap-3 p-4.5 md:p-6">
        <Row gap={3} justify="between" align="center" wrap>
          <Text variant="heading" accessibilityRole="header" className="min-w-36 flex-1 text-2xl">
            {option.vendor.name}
          </Text>
          <StatusChip {...standingChip(option)} />
        </Row>
        <Text tone="muted">{vendorPitch(option)}</Text>
        <Text weight={price ? "extrabold" : "normal"}>
          {price ? priceText(price) : noPriceLine(chosen)}
        </Text>
        <Button
          variant={isAsking ? "primary" : "secondary"}
          fullWidth
          {...link(familyVendorHref(projectId, option.id))}
          testID="vendor-chosen-open"
        >
          {isAsking ? "Look at the price" : "See their page"}
        </Button>
      </View>
    </Card>
  );
}
