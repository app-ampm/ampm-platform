import { useState } from "react";
import { View } from "react-native";

import type { VendorOptionItem, VendorQuote, WeddingProjectStaffView } from "@ampm/core";
import { Button, InternalPanel, Row, SectionError, Skeleton, Text } from "@ampm/ui";

import type { QuoteTarget } from "./quote-form";
import { QuoteRow } from "./quote-row";
import { QuoteSheet } from "./quote-sheet";
import { RemoveQuoteSheet } from "./remove-quote-sheet";
import { isOpenOption, useVendorPricePermissions } from "./use-vendor-price-permissions";
import { useWeddingPrices } from "./use-wedding-prices";

export interface QuotesPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
}

interface LoadedProps extends QuotesPanelProps {
  readonly quotes: readonly VendorQuote[];
  readonly canKeep: boolean;
}

const AddQuote = ({ onPress }: { readonly onPress: () => void }) => (
  <Row>
    <Button variant="secondary" size="sm" icon="plus" onPress={onPress} testID="quote-add">
      Write down a quote
    </Button>
  </Row>
);

/** The quotes, and what their buttons open over the page. */
function LoadedQuotes({ wedding, option, quotes, canKeep }: LoadedProps) {
  const [target, setTarget] = useState<QuoteTarget | null>(null);
  const [leaving, setLeaving] = useState<VendorQuote | null>(null);
  const projectId = wedding.id;
  return (
    <>
      <InternalPanel label="What they ask us. The family never sees this" testID="vendor-quotes">
        {quotes.length === 0 ? <Text className="text-md">No quote written down yet.</Text> : null}
        {quotes.length > 0 ? (
          <View accessibilityRole="list" className="border-b border-subtle">
            {quotes.map((quote) => (
              <QuoteRow
                key={quote.id}
                {...{ projectId, quote, canKeep }}
                onEdit={setTarget}
                onRemove={setLeaving}
              />
            ))}
          </View>
        ) : null}
        {canKeep ? <AddQuote onPress={() => setTarget("new")} /> : null}
      </InternalPanel>
      {canKeep ? (
        <>
          <QuoteSheet {...{ projectId, option, target }} onClose={() => setTarget(null)} />
          <RemoveQuoteSheet
            projectId={projectId}
            quote={leaving}
            onClose={() => setLeaving(null)}
          />
        </>
      ) : null}
    </>
  );
}

/**
 * Everything a vendor asked AMPM for its work on the wedding, the newest first (TW-62, D-332): for those who may know
 * AMPM's costs, and nobody else is even asked for it.
 *
 *   <QuotesPanel wedding={wedding} option={option} />
 */
export function QuotesPanel({ wedding, option }: QuotesPanelProps) {
  const { keepsQuotes } = useVendorPricePermissions(wedding);
  const { readsQuotes, quotes, quotesOf } = useWeddingPrices(wedding);
  if (!readsQuotes) return null;
  if (quotes.isError) {
    return (
      <SectionError
        title="What they ask us"
        error={quotes.error}
        onRetry={() => void quotes.refetch()}
      />
    );
  }
  if (quotes.isPending) return <Skeleton className="h-28 w-full" />;
  const canKeep = keepsQuotes && isOpenOption(option);
  return <LoadedQuotes {...{ wedding, option, canKeep }} quotes={quotesOf(option.id)} />;
}
