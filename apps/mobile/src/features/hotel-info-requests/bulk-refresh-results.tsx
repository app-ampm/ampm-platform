import { useState } from "react";
import { View } from "react-native";

import { formatDay, type HotelInfoRequestBulkItem } from "@ampm/core";
import { Button, Callout, copyText, Stack, Text } from "@ampm/ui";

import { bulkLineText, bulkSummaryText } from "./bulk-refresh.format";

type Created = Extract<HotelInfoRequestBulkItem, { outcome: "created" }>;

/** A created request: its reference, its link to select or copy, its expiry and its email. */
function CreatedLine({ item }: { readonly item: Created }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async (): Promise<void> => setCopied((await copyText?.(item.link.url)) ?? false);
  return (
    <Stack gap={2} testID={`bulk-line-${item.hotelId}`}>
      <Text variant="label">
        {item.reference} · {item.hotelName}
      </Text>
      <View className="rounded bg-primary/6 px-3.5 py-3">
        <Text variant="data" selectable>
          {item.link.url}
        </Text>
      </View>
      <Text variant="bodySmall" tone="muted">
        Valid until {formatDay(item.link.expiresAt)}. {bulkLineText(item)}
      </Text>
      {copyText ? (
        <Button
          variant="secondary"
          size="sm"
          icon="copy"
          onPress={() => void copy()}
          accessibilityLabel={`Copy the link for ${item.hotelName}`}
          testID={`bulk-copy-${item.hotelId}`}
        >
          {copied === true ? "Copied" : "Copy link"}
        </Button>
      ) : null}
      {copied === false ? (
        <Text variant="bodySmall" tone="brand" accessibilityRole="alert">
          Could not copy: select the link above and copy it.
        </Text>
      ) : null}
    </Stack>
  );
}

/** A skipped hotel and why. */
function SkippedLine({ item }: { readonly item: HotelInfoRequestBulkItem }) {
  return (
    <Stack gap={1} testID={`bulk-line-${item.hotelId}`}>
      <Text variant="label">{item.hotelName ?? "A hotel no longer in the catalogue"}</Text>
      <Text variant="bodySmall" tone="muted">
        {bulkLineText(item)}
      </Text>
    </Stack>
  );
}

export interface BulkRefreshResultsProps {
  readonly items: readonly HotelInfoRequestBulkItem[];
}

/**
 * The answer of "Request updates" (Slice 14, D-201): how many requests were made and skipped, the
 * warning that each link shows only now, then one line per hotel in the order chosen. A created line has
 * its link to select or copy and what became of its email; a skipped one says why. The sheet forgets the
 * links on close.
 *
 *   {bulk.data ? <BulkRefreshResults items={bulk.data.items} /> : null}
 */
export function BulkRefreshResults({ items }: BulkRefreshResultsProps) {
  const anyLink = items.some((item) => item.outcome === "created");
  return (
    <Stack gap={4} testID="bulk-results">
      <Text variant="heading">{bulkSummaryText(items)}</Text>
      {anyLink ? (
        <Callout kind="warning" title="Links shown only now" blur={false}>
          AMPM keeps no copy of these links. Copy any that were not emailed before closing; a lost
          one can be reissued from its request.
        </Callout>
      ) : null}
      {items.map((item) => (
        // A flat rim, not a Card: only the sheet's own panel blurs.
        <View key={item.hotelId} className="rounded border border-primary/16 p-3">
          {item.outcome === "created" ? <CreatedLine item={item} /> : <SkippedLine item={item} />}
        </View>
      ))}
    </Stack>
  );
}
