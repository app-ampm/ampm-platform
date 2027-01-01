import { useState } from "react";
import { View } from "react-native";

import { formatDay, type HotelInfoRequestBulkItem } from "@ampm/core";
import { Button, Callout, copyText, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { bulkLineText, bulkSummaryText } from "./bulk-refresh.format";

type Created = Extract<HotelInfoRequestBulkItem, { outcome: "created" }>;

/** A created request: its reference, its link to select or copy, its expiry and its email. */
function CreatedLine({ item }: { readonly item: Created }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async (): Promise<void> => setCopied((await copyText?.(item.link.url)) ?? false);
  return (
    <Stack gap={2} testID={`bulk-line-${item.hotelId}`}>
      <Text weight="semibold" tone="primary">
        {item.hotelName}, {item.reference}
      </Text>
      <View className="rounded bg-surface-inset px-3.5 py-3">
        <Text variant="data" selectable>
          {item.link.url}
        </Text>
      </View>
      <Text tone="muted" className="text-sm">
        It works until {formatDay(item.link.expiresAt)}. {bulkLineText(item)}
      </Text>
      {copyText ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => void copy()}
          accessibilityLabel={`Copy the link for ${item.hotelName}`}
          testID={`bulk-copy-${item.hotelId}`}
        >
          {copied === true ? "Copied" : "Copy link"}
        </Button>
      ) : null}
      {copied === false ? (
        <Text variant="bodySmall" tone="alert" accessibilityRole="alert">
          Could not copy it. Select the link above and copy it.
        </Text>
      ) : null}
    </Stack>
  );
}

/** A skipped hotel and why. */
function SkippedLine({ item }: { readonly item: HotelInfoRequestBulkItem }) {
  return (
    <Stack gap={1} testID={`bulk-line-${item.hotelId}`}>
      <Text weight="semibold" tone="primary">
        {item.hotelName ?? "A hotel no longer in our list"}
      </Text>
      <Text tone="muted" className="text-sm">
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
      <Text>{bulkSummaryText(items)}</Text>
      {anyLink ? (
        <Callout kind="warning" title="You see these links only now">
          We keep no copy. Copy any that were not emailed before you close. For a lost one, make a
          new link from its form.
        </Callout>
      ) : null}
      <RowList>
        {items.map((item) => (
          <View key={item.hotelId} className="border-t border-subtle py-4">
            {item.outcome === "created" ? <CreatedLine item={item} /> : <SkippedLine item={item} />}
          </View>
        ))}
      </RowList>
    </Stack>
  );
}
