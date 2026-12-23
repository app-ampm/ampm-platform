import { View } from "react-native";

import { useVendorWeddings } from "@ampm/api-client";
import type { VendorWeddingItem } from "@ampm/core";
import {
  InternalFigure,
  ListItem,
  LoadMore,
  Row,
  SectionError,
  Skeleton,
  StatusChip,
  Text,
} from "@ampm/ui";
import { can } from "@ampm/policy";

import { Panel } from "@/components/panel";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { daysAsked, vendorWeddingChips, vendorWeddingMoney } from "./vendor-options.format";

const TITLE = "Work with us";

/** What it is for, and on which days: "Photography for the Sangeet. 13 Feb 2027". */
const lineOf = (it: VendorWeddingItem): string =>
  `${it.category.name}${it.function ? `, ${it.function.name}` : ""}. ${daysAsked(it)}`;

/** Where the vendor stands there, and what AMPM pays it, for who may know. */
function WeddingMarks({ it }: { readonly it: VendorWeddingItem }) {
  const money = vendorWeddingMoney(it);
  return (
    <Row gap={2} align="center" wrap className="shrink">
      {vendorWeddingChips(it).map((chip) => (
        <StatusChip key={chip.label} {...chip} size="sm" />
      ))}
      {money ? <InternalFigure>{money}</InternalFigure> : null}
    </Row>
  );
}

/** One wedding: the way to the vendor's page there, for someone who works on it. */
function WeddingRow({
  it,
  isFirst,
}: {
  readonly it: VendorWeddingItem;
  readonly isFirst: boolean;
}) {
  const link = usePageLink();
  const { wedding } = it;
  const principal = useWeddingPrincipal()(wedding);
  const mayOpen =
    principal !== null &&
    can(principal, "projects.wedding_projects.read", { projectId: wedding.id });
  const spoken = [
    wedding.name,
    lineOf(it),
    ...vendorWeddingChips(it).map(({ label }) => label),
    vendorWeddingMoney(it),
  ];
  return (
    <ListItem
      tone="plain"
      title={wedding.name}
      subtitle={lineOf(it)}
      footer={<WeddingMarks it={it} />}
      showChevron={mayOpen}
      {...(mayOpen ? link(weddingVendorHref(wedding.id, it.id)) : {})}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      className={isFirst ? "border-t-0" : undefined}
      testID={`vendor-wedding-${it.id}`}
    />
  );
}

/**
 * The weddings a vendor was offered for, the latest first, on its own page (TW-61, D-330): every one for the Vendor
 * Coordinator, and their own for a Project Manager; with the contract, what AMPM pays and what it has paid, for who may
 * know each (D-335).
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
