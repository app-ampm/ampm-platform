import { useVendorWeddings } from "@ampm/api-client";
import type { VendorWeddingItem } from "@ampm/core";
import {
  InternalFigure,
  ListItem,
  LoadMore,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";
import { can } from "@ampm/policy";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { daysAsked, vendorWeddingChips, vendorWeddingMoney } from "./vendor-options.format";

const TITLE = "Work with us";

/** What it is for, and on which days: "Photography for the Sangeet. 13 Feb 2027". */
const lineOf = (it: VendorWeddingItem): string =>
  `${it.category.name}${it.function ? `, ${it.function.name}` : ""}. ${daysAsked(it)}`;

/** Where the vendor stands there, and that its contract is still to be signed. */
function WeddingMarks({ it }: { readonly it: VendorWeddingItem }) {
  return vendorWeddingChips(it).map((chip) => <StatusMark key={chip.label} {...chip} />);
}

/** One wedding: the way to the vendor's page there, for someone who works on it. */
function WeddingRow({ it }: { readonly it: VendorWeddingItem }) {
  const link = usePageLink();
  const isWide = useLayoutAt("md");
  const { wedding } = it;
  const money = vendorWeddingMoney(it);
  const principal = useWeddingPrincipal()(wedding);
  const mayOpen =
    principal !== null &&
    can(principal, "projects.wedding_projects.read", { projectId: wedding.id });
  const spoken = [
    wedding.name,
    lineOf(it),
    ...vendorWeddingChips(it).map(({ label }) => label),
    money,
  ];
  return (
    <ListItem
      tone="plain"
      title={wedding.name}
      subtitle={lineOf(it)}
      trailing={
        isWide ? (
          <Stack gap={1} className="items-end">
            <WeddingMarks it={it} />
          </Stack>
        ) : undefined
      }
      footer={
        isWide && !money ? undefined : (
          <>
            {isWide ? null : <WeddingMarks it={it} />}
            {money ? <InternalFigure>{money}</InternalFigure> : null}
          </>
        )
      }
      showChevron={mayOpen}
      {...(mayOpen ? link(weddingVendorHref(wedding.id, it.id)) : {})}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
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
    <Section title={TITLE} testID="vendor-weddings">
      {weddings.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!weddings.isPending && weddings.items.length === 0 ? (
        <Text tone="muted">Not offered for a wedding yet.</Text>
      ) : null}
      {weddings.items.length > 0 ? (
        <RowList>
          {weddings.items.map((it) => (
            <WeddingRow key={it.id} it={it} />
          ))}
        </RowList>
      ) : null}
      <LoadMore
        hasMore={weddings.hasMore}
        loading={weddings.isLoadingMore}
        failed={weddings.loadMoreError}
        onLoadMore={weddings.loadMore}
        testID="vendor-weddings-more"
      />
    </Section>
  );
}
