import { useState } from "react";

import { useMe, useWeddingPayments } from "@ampm/api-client";
import {
  MAX_PAYMENT_MILESTONES,
  type WeddingPayments as PaymentsOfWedding,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, EmptyState, Section, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { BillsPanel } from "./bills-panel";
import { CancelledInvoices } from "./cancelled-invoices";
import { HowTheyPay } from "./how-they-pay";
import { MilestoneSheet } from "./milestone-sheet";
import { MilestonesTable } from "./milestones-table";
import { NextInvoice } from "./next-invoice";
import { totalsWords } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

function PaymentsLoading() {
  return (
    <Stack gap={4.5} testID="payments-loading">
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-56 w-full" />
    </Stack>
  );
}

interface FamilyProps extends WeddingOf {
  readonly payments: PaymentsOfWedding;
}

/** The parts the family pays in, each with its invoice, or that nothing is planned yet. */
function ToTheFamily({ wedding, payments }: FamilyProps) {
  const { milestones, totals } = payments;
  return (
    <Section title="To the family" lead={`${totalsWords(totals)}.`} testID="payments-family">
      <MilestonesTable projectId={wedding.id} payments={{ milestones }} />
    </Section>
  );
}

interface ClientHalfProps extends WeddingOf {
  readonly onAdd: () => void;
}

/** That nothing is planned yet, with the way to begin for whoever may. */
function NoParts({ onAdd }: { readonly onAdd: (() => void) | undefined }) {
  return (
    <EmptyState
      icon="rupee"
      title="No milestones yet"
      description="Say in which parts the family pays, and by when. Each part gets an invoice."
      action={onAdd && { label: "Add a milestone", onPress: onAdd, variant: "primary" }}
      testID="payments-none"
    />
  );
}

/**
 * What the client pays AMPM at the left, over the bills, and what there is to do about it beside them. One layout from the
 * first moment on: a bill being written down stays open when the milestones arrive after it.
 */
function ClientHalf({ wedding, onAdd }: ClientHalfProps) {
  const { client, bills } = usePaymentPermissions(wedding);
  const asked = useWeddingPayments(wedding.id);
  const payments = asked.data;
  const hasParts = payments !== undefined && payments.milestones.length > 0;
  const toTheFamily = hasParts ? (
    <ToTheFamily wedding={wedding} payments={payments} />
  ) : payments ? (
    <NoParts onAdd={client.canAdd ? onAdd : undefined} />
  ) : asked.isError ? (
    <SectionError title="To the family" error={asked.error} onRetry={() => void asked.refetch()} />
  ) : (
    <PaymentsLoading />
  );
  return (
    <PageColumns
      look="close"
      ratio={2.2}
      at="xl"
      isWholeAlone
      main={
        <>
          {toTheFamily}
          {bills.reads.length > 0 ? <BillsPanel wedding={wedding} /> : null}
          {payments ? <CancelledInvoices invoices={payments.cancelled} /> : null}
        </>
      }
      side={
        hasParts ? (
          <>
            <NextInvoice wedding={wedding} payments={payments} />
            <HowTheyPay reference={payments.reference} />
          </>
        ) : null
      }
    />
  );
}

/** Whether there is a way to add one more part at the top of the page: not while there is none, nor past the most. */
function useCanAddAnother(wedding: WeddingProjectStaffView): boolean {
  const { client } = usePaymentPermissions(wedding);
  const { data } = useWeddingPayments(wedding.id, { enabled: client.canRead });
  const count = data?.milestones.length ?? 0;
  return client.canAdd && count > 0 && count < MAX_PAYMENT_MILESTONES;
}

function OpenPayments({ wedding }: WeddingOf) {
  const { client } = usePaymentPermissions(wedding);
  const canAddAnother = useCanAddAnother(wedding);
  const [isAdding, setIsAdding] = useState(false);
  const add = (): void => setIsAdding(true);
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="payments"
        actions={
          canAddAnother ? (
            <Button variant="secondary" onPress={add} testID="milestone-add">
              Add a milestone
            </Button>
          ) : undefined
        }
      />
      <Stack gap={9} className="lg:gap-12" testID="wedding-payments">
        {client.canRead ? (
          <ClientHalf wedding={wedding} onAdd={add} />
        ) : (
          <BillsPanel wedding={wedding} />
        )}
      </Stack>
      <MilestoneSheet
        projectId={wedding.id}
        target={isAdding ? "new" : null}
        onClose={() => setIsAdding(false)}
      />
    </>
  );
}

/**
 * A wedding's payments (TW-81, TW-82, AInvoices, D-325): what its client pays in parts, each with its invoice, and
 * apart from that what its hotels and vendors ask AMPM for, which no client reads. Each half is there for those who
 * may read it.
 *
 *   <WeddingPayments wedding={wedding} />
 */
export function WeddingPayments({ wedding }: WeddingOf) {
  const { canOpen } = usePaymentPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenPayments wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="payments" />
      {isKnown ? (
        <EmptyState icon="lock" title="Payments aren’t part of your role" />
      ) : (
        <PaymentsLoading />
      )}
    </>
  );
}
