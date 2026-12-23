import { View } from "react-native";

import { useVendorWeddingQuotes } from "@ampm/api-client";
import { formatDay, type VendorWeddingQuote } from "@ampm/core";
import { can } from "@ampm/policy";
import { InternalPanel, ListItem, LoadMore, SectionError, Skeleton, Text } from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

const TITLE = "What they asked us";

/** What it was for: "Photography, Sangeet. Came 12 Dec 2026". */
const lineOf = ({ category, function: fn, receivedOn }: VendorWeddingQuote): string =>
  `${category.name}${fn ? `, ${fn.name}` : ""}. Came ${formatDay(receivedOn)}`;

/** One quote: the way to the vendor's page on that wedding, for someone who works on it. */
function AskedRow({ it, isFirst }: { readonly it: VendorWeddingQuote; readonly isFirst: boolean }) {
  const link = usePageLink();
  const { wedding, amount, versionNumber } = it;
  const principal = useWeddingPrincipal()(wedding);
  const mayOpen =
    principal !== null &&
    can(principal, "projects.wedding_projects.read", { projectId: wedding.id });
  const asked = `${costText(amount)}, version ${versionNumber}`;
  return (
    <ListItem
      tone="plain"
      title={asked}
      subtitle={`${wedding.name}. ${lineOf(it)}`}
      showChevron={mayOpen}
      {...(mayOpen ? link(weddingVendorHref(wedding.id, it.optionId)) : {})}
      accessibilityLabel={`${asked}, ${wedding.name}, ${lineOf(it)}`}
      className={isFirst ? "border-t-0" : undefined}
      testID={`vendor-asked-${it.id}`}
    />
  );
}

/**
 * What a vendor asked AMPM on every wedding, the latest first, on its own page (TW-61, D-332): what a new quote of
 * theirs is held against. Only for those who may know AMPM's costs; a Project Manager reads their own weddings'.
 *
 *   <VendorAskedPanel vendorId={vendor.id} />
 */
export function VendorAskedPanel({ vendorId }: { readonly vendorId: string }) {
  const quotes = useVendorWeddingQuotes(vendorId);
  if (quotes.isError) {
    return <SectionError title={TITLE} error={quotes.error} onRetry={quotes.refetch} />;
  }
  return (
    <InternalPanel testID="vendor-asked">
      <Text variant="label">{TITLE}</Text>
      {quotes.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!quotes.isPending && quotes.items.length === 0 ? <Text>No quote from them yet.</Text> : null}
      <View accessibilityRole="list">
        {quotes.items.map((it, index) => (
          <AskedRow key={it.id} it={it} isFirst={index === 0} />
        ))}
      </View>
      <LoadMore
        hasMore={quotes.hasMore}
        loading={quotes.isLoadingMore}
        failed={quotes.loadMoreError}
        onLoadMore={quotes.loadMore}
        testID="vendor-asked-more"
      />
    </InternalPanel>
  );
}
