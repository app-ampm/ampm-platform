import { useWeddingVendors } from "@ampm/api-client";
import { formatNearDay, type VendorQuote, type WeddingProjectStaffView } from "@ampm/core";
import { ListItem, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useWeddingPrices } from "@/features/vendor-prices/use-wedding-prices";
import { costText } from "@/features/wedding-budget/budget.format";
import { ListSection } from "@/features/weddings/list-section";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

const written = (day: string, now: Date): string => formatNearDay(day, now, { day: "written" });

/** What they ask, and until when: "₹7,80,000, good until 22 December". */
function askedLine({ amount, validUntil, standing }: VendorQuote, now: Date): string {
  const until = validUntil
    ? `, good until ${written(validUntil, now)}`
    : standing === "ended"
      ? ", no longer good"
      : "";
  return `${costText(amount)}${until}`;
}

/** One quote: whose and which, what it asks, the day it came, and the way to the vendor's page. */
function QuoteLine(props: {
  readonly projectId: string;
  readonly quote: VendorQuote;
  readonly vendor: string;
}) {
  const { projectId, quote, vendor } = props;
  const link = usePageLink();
  const now = new Date();
  const title = `${vendor}, quote ${quote.versionNumber}`;
  const line = askedLine(quote, now);
  const day = written(quote.receivedOn, now);
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={line}
      trailing={
        <Text tone="muted" className="text-sm">
          {day}
        </Text>
      }
      showChevron
      {...link(weddingVendorHref(projectId, quote.optionId))}
      accessibilityLabel={`${title}, ${line}, came ${day}`}
      testID={`quote-had-${quote.id}`}
    />
  );
}

/**
 * What the wedding's vendors asked for, the latest first (AContracts): only for who may read their quotes.
 *
 *   <QuotesHad wedding={wedding} />
 */
export function QuotesHad({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { quotes } = useWeddingPrices(wedding);
  const vendors = useWeddingVendors(wedding.id);
  const nameOf = new Map(vendors.data?.items.map(({ id, vendor }) => [id, vendor.name]));
  const items = (quotes.data?.items ?? [])
    .filter(({ optionId }) => nameOf.has(optionId))
    .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));
  const query = {
    isPending: quotes.isPending || vendors.isPending,
    error: quotes.data && vendors.data ? null : (quotes.error ?? vendors.error),
    refetch: () => Promise.all([quotes.refetch(), vendors.refetch()]),
  };
  return (
    <ListSection title="Quotes we’ve had" query={query} testID="contracts-quotes">
      {items.length === 0 ? (
        <Text tone="muted">None yet. What a vendor asks for is written down on its own page.</Text>
      ) : (
        <RowList>
          {items.map((quote) => (
            <QuoteLine
              key={quote.id}
              projectId={wedding.id}
              quote={quote}
              vendor={nameOf.get(quote.optionId) ?? ""}
            />
          ))}
        </RowList>
      )}
    </ListSection>
  );
}
