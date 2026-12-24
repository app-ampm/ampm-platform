import type { VendorProposalItem } from "@ampm/core";
import { clientAmount, formatDay } from "@ampm/core";
import { InternalFigure, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";
import { View } from "react-native";

import { TickedList } from "@/components/ticked-list";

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
      <TickedList items={inclusions} />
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
