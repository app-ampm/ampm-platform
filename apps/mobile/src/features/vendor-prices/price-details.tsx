import type { VendorProposalItem } from "@ampm/core";
import { clientAmount, formatDay } from "@ampm/core";
import { MoneyText, Row, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TickedList } from "@/components/ticked-list";

import { versionChip } from "./vendor-prices.format";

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
 * One version as the family reads it, with where it stands. What it costs AMPM is not here but in a box of its own.
 *
 *   <PriceDetails version={versions[0]} />
 */
export function PriceDetails({ version }: VersionOf) {
  const { amount, versionNumber, title, description, validUntil } = version;
  return (
    <Stack gap={3.5}>
      <Stack gap={1}>
        <Row gap={4} align="center" wrap>
          <MoneyText amount={clientAmount(amount.minor)} variant="title" testID="price-shown" />
          <StatusMark {...versionChip(version)} testID="price-status" />
        </Row>
        <Text tone="muted">{`${title}. Version ${versionNumber}`}</Text>
      </Stack>
      <Inclusions version={version} />
      {description ? <Text>{description}</Text> : null}
      {validUntil ? <Text tone="muted">{`Good until ${formatDay(validUntil)}`}</Text> : null}
    </Stack>
  );
}
