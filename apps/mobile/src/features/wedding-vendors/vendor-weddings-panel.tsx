import { View } from "react-native";

import { useVendorWeddings } from "@ampm/api-client";
import type { VendorWedding } from "@ampm/core";
import { ListItem, LoadMore, SectionError, Skeleton, StatusChip, Text } from "@ampm/ui";
import { can } from "@ampm/policy";

import { Panel } from "@/components/panel";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { daysAsked, vendorWeddingChip } from "./vendor-options.format";

const TITLE = "Weddings";

/** What it is for, and on which days: "Photography for the Sangeet. 13 Feb 2027". */
const lineOf = (it: VendorWedding): string =>
  `${it.category.name}${it.function ? `, ${it.function.name}` : ""}. ${daysAsked(it)}`;

/** One wedding: the way to the vendor's page there, for someone who works on it. */
function WeddingRow({ it, isFirst }: { readonly it: VendorWedding; readonly isFirst: boolean }) {
  const link = usePageLink();
  const { wedding } = it;
  const principal = useWeddingPrincipal()(wedding);
  const mayOpen =
    principal !== null &&
    can(principal, "projects.wedding_projects.read", { projectId: wedding.id });
  const chip = vendorWeddingChip(it);
  return (
    <ListItem
      tone="plain"
      title={wedding.name}
      subtitle={lineOf(it)}
      footer={<StatusChip {...chip} size="sm" />}
      showChevron={mayOpen}
      {...(mayOpen ? link(weddingVendorHref(wedding.id, it.id)) : {})}
      accessibilityLabel={`${wedding.name}, ${lineOf(it)}, ${chip.label}`}
      className={isFirst ? "border-t-0" : undefined}
      testID={`vendor-wedding-${it.id}`}
    />
  );
}

/**
 * The weddings a vendor was offered for, the latest first, on its own page (TW-61, D-330): every one for the Vendor
 * Coordinator, and their own for a Project Manager.
 *
 *   <VendorWeddingsPanel vendorId={vendor.id} />
 */
export function VendorWeddingsPanel({ vendorId }: { readonly vendorId: string }) {
  const weddings = useVendorWeddings(vendorId);
  if (weddings.isError) {
    return <SectionError title={TITLE} error={weddings.error} onRetry={weddings.refetch} />;
  }
  return (
    <Panel title={TITLE} testID="vendor-weddings">
      {weddings.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!weddings.isPending && weddings.items.length === 0 ? (
        <Text tone="muted">Not offered for a wedding yet.</Text>
      ) : null}
      <View accessibilityRole="list">
        {weddings.items.map((it, index) => (
          <WeddingRow key={it.id} it={it} isFirst={index === 0} />
        ))}
      </View>
      <LoadMore
        hasMore={weddings.hasMore}
        loading={weddings.isLoadingMore}
        failed={weddings.loadMoreError}
        onLoadMore={weddings.loadMore}
        testID="vendor-weddings-more"
      />
    </Panel>
  );
}
