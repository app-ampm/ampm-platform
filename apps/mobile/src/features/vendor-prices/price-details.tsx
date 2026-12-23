import type { VendorProposalItem } from "@ampm/core";
import { clientAmount, formatDay } from "@ampm/core";
import { Icon, InternalFigure, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";
import { View } from "react-native";

import { costWords, versionChip } from "./vendor-prices.format";

interface VersionOf {
  readonly version: VendorProposalItem;
}

/** What is in the price, one thing on each line. */
function Inclusions({ version: { inclusions } }: VersionOf) {
  if (inclusions.length === 0) return null;
  return (
    <Stack gap={1.5}>
      <Text variant="label">What’s in the price</Text>
      <View accessibilityRole="list" className="gap-1.5">
        {inclusions.map((inclusion, index) => (
          // Two lines may read the same, and none of them has a name of its own.
          <Row key={index} gap={2} align="start">
            <Icon name="check" size="sm" className="mt-1" />
            <Text className="min-w-0 flex-1">{inclusion}</Text>
          </Row>
        ))}
      </View>
    </Stack>
  );
}

/**
 * One version as the family reads it, with where it stands; and what it costs AMPM, boxed, for the few who may know.
 *
 *   <PriceDetails version={versions[0]} />
 */
export function PriceDetails({ version }: VersionOf) {
  const { amount, versionNumber, title, description, validUntil } = version;
  const cost = costWords(version);
  return (
    <Stack gap={3.5}>
      <Stack gap={1.5}>
        <Row gap={3} wrap>
          <MoneyText amount={clientAmount(amount.minor)} variant="title" testID="price-shown" />
          <View>
            <StatusChip {...versionChip(version)} testID="price-status" />
          </View>
          {cost ? <InternalFigure testID="price-cost-shown">{cost}</InternalFigure> : null}
        </Row>
        <Text tone="muted">{`${title}. Version ${versionNumber}`}</Text>
      </Stack>
      <Inclusions version={version} />
      {description ? <Text>{description}</Text> : null}
      {validUntil ? <Text tone="muted">{`Good until ${formatDay(validUntil)}`}</Text> : null}
    </Stack>
  );
}
