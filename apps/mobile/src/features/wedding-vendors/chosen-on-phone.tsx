import { View } from "react-native";

import type { VendorOptionItem } from "@ampm/core";
import { Button, Card, Row, Text } from "@ampm/ui";

import type { PriceFigures } from "@/features/vendor-prices/vendor-prices.format";
import { VendorCover } from "@/features/vendors/vendor-cover";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionNotes, OptionStanding } from "./option-marks";
import { OwnFigures, PriceAndStanding } from "./option-rows";
import { whatFor } from "./vendor-options.format";

export interface ChosenOnPhoneProps {
  readonly projectId: string;
  readonly chosen: VendorOptionItem;
  /** Its prices; left out for someone who reads none. */
  readonly figures?: PriceFigures | undefined;
}

/**
 * The vendor the family chose, over the others on a phone (AmVendors): its picture once it has one, what it would do,
 * its price, and the way to its page.
 */
export function ChosenOnPhone({ projectId, chosen, figures }: ChosenOnPhoneProps) {
  const link = usePageLink();
  const { vendor, category, scopeText } = chosen;
  return (
    <Card padding="none" className="overflow-hidden" testID="vendor-chosen">
      {vendor.coverUrl ? (
        <VendorCover vendor={{ ...vendor, primaryCategory: category }} className="h-40 w-full" />
      ) : null}
      <View className="gap-3 p-5">
        <Row gap={2} wrap align="start">
          <Text variant="heading" className="min-w-48 flex-1">
            {vendor.name}
          </Text>
          <OptionStanding option={chosen} />
        </Row>
        <Text className="text-md" numberOfLines={4}>
          {scopeText ?? whatFor(chosen, new Date())}
        </Text>
        <Row gap={2} wrap>
          <OptionNotes option={chosen} />
          {figures ? <OwnFigures {...figures} /> : null}
        </Row>
        <Row gap={3} justify="between" align="end">
          <View className="items-start">
            {figures?.version ? <PriceAndStanding version={figures.version} /> : null}
          </View>
          <Button
            variant="secondary"
            {...link(weddingVendorHref(projectId, chosen.id))}
            accessibilityLabel={`Open ${vendor.name}`}
            testID="vendor-chosen-open"
          >
            Open
          </Button>
        </Row>
      </View>
    </Card>
  );
}
