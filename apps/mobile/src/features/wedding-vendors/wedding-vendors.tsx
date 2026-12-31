import { useState } from "react";

import { useMe, useWeddingVendors } from "@ampm/api-client";
import type { VendorOptionItem, WeddingProjectStaffView, WeddingVendors } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";

import { AddVendorsSheet, type AddVendorsTarget } from "./add-vendors-sheet";
import { SendOptionsSheet } from "./send-options-sheet";
import { useShownKind } from "./use-shown-kind";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { VendorsBody } from "./vendors-body";
import { VendorsHeading } from "./vendors-heading";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

function NoVendors({ onAdd }: { readonly onAdd: (() => void) | undefined }) {
  return (
    <EmptyState
      icon="truck"
      title="No vendors yet"
      description={
        onAdd
          ? "Add the ones worth offering, then send them to the family. They see nothing until then."
          : "They show here once somebody offers one."
      }
      action={onAdd ? { label: "Add vendors", variant: "primary", onPress: onAdd } : undefined}
      testID="wedding-vendors-none"
    />
  );
}

/** The heading, the vendors, and the two sheets that open over them. */
function LoadedVendors({ wedding, vendors }: WeddingOf & { readonly vendors: WeddingVendors }) {
  const { items, approvers } = vendors;
  const { canOffer } = useVendorOptionPermissions(wedding);
  const kinds = useShownKind(items);
  const [adding, setAdding] = useState<AddVendorsTarget | null>(null);
  const [isSending, setSending] = useState(false);
  const add = canOffer ? () => setAdding({ categoryId: null }) : undefined;
  const of: WeddingOf & { readonly options: readonly VendorOptionItem[] } = {
    wedding,
    options: items,
  };
  return (
    <Stack gap={6} testID="wedding-vendors">
      <VendorsHeading
        {...of}
        isSendMain={!kinds.hasChosenCard}
        onAdd={add}
        onSend={() => setSending(true)}
      />
      {items.length === 0 ? (
        <NoVendors onAdd={add} />
      ) : (
        <VendorsBody {...of} kinds={kinds} onAdd={setAdding} />
      )}
      {canOffer ? (
        <AddVendorsSheet {...of} target={adding} onClose={() => setAdding(null)} />
      ) : null}
      <SendOptionsSheet
        {...of}
        hasApprover={approvers.length > 0}
        isOpen={isSending}
        onClose={() => setSending(false)}
      />
    </Stack>
  );
}

const VendorsLoading = () => <Skeleton className="h-72 w-full" testID="wedding-vendors-loading" />;

/** What stands in for the vendors: they are on their way, did not come, or are not this person's to read. */
function WithoutVendors({ wedding }: WeddingOf) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const { isError, error, refetch } = useWeddingVendors(wedding.id, { enabled: canOpen });
  const isKnown = useMe().data !== undefined;
  if (isKnown && !canOpen) {
    return <EmptyState icon="lock" title="Vendors aren’t part of your role" />;
  }
  if (!isError) return <VendorsLoading />;
  return <SectionError title="Vendors" error={error} onRetry={() => void refetch()} />;
}

/**
 * TW-38, the vendors AMPM offers a wedding (AVendors, D-330): one kind of work at a time, each vendor with what it is
 * for, where it stands with the family, whether it is free and what it would cost (D-332), and beside them the one the
 * family chose; as many or as few as the team likes. The family sees one from the day it is sent.
 *
 *   <WeddingVendors wedding={wedding} />
 */
export function WeddingVendors({ wedding }: WeddingOf) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const { data } = useWeddingVendors(wedding.id, { enabled: canOpen });
  if (canOpen && data) return <LoadedVendors wedding={wedding} vendors={data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="vendors" />
      <WithoutVendors wedding={wedding} />
    </>
  );
}
