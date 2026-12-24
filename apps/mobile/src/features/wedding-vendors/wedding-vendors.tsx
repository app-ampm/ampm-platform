import { useState } from "react";

import { useMe, useWeddingVendors } from "@ampm/api-client";
import type { VendorOptionItem, WeddingProjectStaffView, WeddingVendors } from "@ampm/core";
import { Callout, EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { useWeddingPrices } from "@/features/vendor-prices/use-wedding-prices";

import { AddVendorsSheet, type AddVendorsTarget } from "./add-vendors-sheet";
import { GoneOptions } from "./gone-options";
import { OptionChips } from "./option-chips";
import { OptionGroup } from "./option-group";
import { SendOptionsSheet } from "./send-options-sheet";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { FAMILY_SEES, isGone, vendorGroups } from "./vendor-options.format";
import { VendorsHeading } from "./vendors-heading";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

interface VendorsBodyProps extends WeddingOf {
  readonly options: readonly VendorOptionItem[];
  readonly onAdd: (target: AddVendorsTarget) => void;
}

/** Each kind of work under its own heading, those that are gone below them. */
function VendorsBody({ wedding, options, onAdd }: VendorsBodyProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const { canOffer } = useVendorOptionPermissions(wedding);
  const { readsPrices, readsQuotes, figuresOf } = useWeddingPrices(wedding);
  const prices = readsPrices ? { readsCosts: readsQuotes, figuresOf } : null;
  const groups = vendorGroups(options);
  // The last of a kind can go while its chip is on: then they all show again.
  const categoryId = groups.some(({ category }) => category.id === chosen) ? chosen : null;
  const shown = groups.filter(({ category }) => categoryId === null || category.id === categoryId);
  return (
    <>
      {groups.length > 1 ? (
        <OptionChips groups={groups} categoryId={categoryId} onCategory={setChosen} />
      ) : null}
      {shown.map((group) => (
        <OptionGroup
          key={group.category.id}
          projectId={wedding.id}
          group={group}
          prices={prices}
          onAdd={canOffer ? () => onAdd({ categoryId: group.category.id }) : undefined}
        />
      ))}
      <Callout kind="info" title="What families see">
        {FAMILY_SEES}
      </Callout>
      <GoneOptions projectId={wedding.id} options={options.filter(isGone)} />
    </>
  );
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
  const [adding, setAdding] = useState<AddVendorsTarget | null>(null);
  const [isSending, setSending] = useState(false);
  const add = canOffer ? () => setAdding({ categoryId: null }) : undefined;
  const of = { wedding, options: items };
  return (
    <Stack gap={4.5} testID="wedding-vendors">
      <VendorsHeading {...of} onAdd={add} onSend={() => setSending(true)} />
      {items.length === 0 ? <NoVendors onAdd={add} /> : <VendorsBody {...of} onAdd={setAdding} />}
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

function OpenVendors({ wedding }: WeddingOf) {
  const { data, isError, error, refetch } = useWeddingVendors(wedding.id);
  if (data) return <LoadedVendors wedding={wedding} vendors={data} />;
  if (!isError) return <VendorsLoading />;
  return <SectionError title="Vendors" error={error} onRetry={() => void refetch()} />;
}

const VendorsLoading = () => (
  <Skeleton className="h-72 w-full rounded-3xl" testID="wedding-vendors-loading" />
);

/**
 * TW-38, the vendors AMPM offers a wedding (Admin-VendorOptions, D-330): each under what it does, with what it is for,
 * where it stands with the family, whether it is free and what it would cost (D-332); as many or as few as the team
 * likes. The family sees one from the day it is sent.
 *
 *   <WeddingVendors wedding={wedding} />
 */
export function WeddingVendors({ wedding }: WeddingOf) {
  const { canOpen } = useVendorOptionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <VendorsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Vendors aren’t part of your role" />;
  return <OpenVendors wedding={wedding} />;
}
