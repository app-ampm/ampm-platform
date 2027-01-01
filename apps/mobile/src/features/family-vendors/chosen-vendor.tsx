import { View } from "react-native";

import { Button, Card, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { familyVendorHref } from "../own-weddings/own-wedding.format";
import { useIsOver } from "../own-weddings/use-is-over";
import {
  noPriceLine,
  priceText,
  standingChip,
  vendorPitch,
  workLine,
} from "./family-vendors.format";
import { priceOn, waitingPrice, type Offer } from "./family-works";
import { VendorPhoto } from "./vendor-photo";

export interface ChosenVendorProps {
  readonly projectId: string;
  readonly chosen: Offer;
}

/**
 * Whom the family chose for a work, and the way to their page: the page's ivory card while their price still waits for a
 * yes.
 *
 *   <ChosenVendor projectId={wedding.id} chosen={work.chosen} />
 */
export function ChosenVendor({ projectId, chosen }: ChosenVendorProps) {
  const link = usePageLink();
  const { option } = chosen;
  const price = priceOn(chosen);
  const isOver = useIsOver(projectId);
  const isAsking = waitingPrice(chosen)?.approval.canDecide === true;
  return (
    <Card
      tone={isAsking ? "ivory" : "night"}
      padding="none"
      className="overflow-hidden md:flex-row"
      testID="vendor-chosen"
    >
      <View className="md:w-1/2">
        <VendorPhoto option={option} className="h-48 md:h-80" />
      </View>
      <View className="gap-3 p-5 md:flex-1 md:justify-center md:px-9 md:py-8">
        <StatusMark {...standingChip(option)} />
        <View className="gap-1">
          <Text variant="heading" accessibilityRole="header" className="text-4xl lg:text-5xl">
            {option.vendor.name}
          </Text>
          <Text className="text-md">{`${workLine(option)}. ${vendorPitch(option)}`}</Text>
        </View>
        <Text weight={price ? "semibold" : "normal"} tone={price ? "primary" : "body"}>
          {price ? priceText(price) : noPriceLine(chosen, isOver)}
        </Text>
        <Button
          variant={isAsking ? "primary" : "secondary"}
          {...link(familyVendorHref(projectId, option.id))}
          className="mt-2 self-start"
          testID="vendor-chosen-open"
        >
          {isAsking ? "Look at the price" : "See their page"}
        </Button>
      </View>
    </Card>
  );
}
