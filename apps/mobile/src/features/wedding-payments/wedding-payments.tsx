import { useState } from "react";

import { useMe, useWeddingPayments } from "@ampm/api-client";
import {
  MAX_PAYMENT_MILESTONES,
  type WeddingPayments as PaymentsOfWedding,
  type WeddingProjectStaffView,
} from "@ampm/core";
import {
  Button,
  Columns,
  EmptyState,
  Row,
  SectionError,
  Skeleton,
  Stack,
  Text,
  type EmptyStateProps,
} from "@ampm/ui";

import { BillsPanel } from "./bills-panel";
import { CancelledInvoices } from "./cancelled-invoices";
import { MilestoneCards } from "./milestone-cards";
import { MilestoneSheet } from "./milestone-sheet";
import { NextInvoice } from "./next-invoice";
import { totalsWords } from "./payments.format";
import { SentInvoices } from "./sent-invoices";
import { usePaymentPermissions } from "./use-payment-permissions";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

function PaymentsLoading() {
  return (
    <Stack gap={4.5} testID="payments-loading">
      <Skeleton className="h-32 w-full rounded-3xl" />
      <Skeleton className="h-56 w-full rounded-3xl" />
    </Stack>
  );
}

const NONE: Pick<EmptyStateProps, "icon" | "title" | "description"> = {
  icon: "rupee",
  title: "No milestones yet",
  description: "Say in which parts the family pays, and by when. Each part gets an invoice.",
};

interface HeadingProps {
  readonly words: string;
  /** Left out for one who only reads, or once a wedding holds all it can. */
  readonly onAdd: (() => void) | undefined;
}

function Heading({ words, onAdd }: HeadingProps) {
  return (
    <Row gap={4} justify="between" align="center" wrap>
      <Stack className="min-w-72 flex-1">
        <Text variant="title" accessibilityRole="header" aria-level={2}>
          Payments
        </Text>
        <Text tone="muted">{words}</Text>
      </Stack>
      {onAdd ? (
        <Button variant="secondary" icon="plus" onPress={onAdd} testID="milestone-add">
          Add a milestone
        </Button>
      ) : null}
    </Row>
  );
}

interface PartsProps extends WeddingOf {
  readonly payments: PaymentsOfWedding;
  readonly onAdd: (() => void) | undefined;
}

/** Its parts, the invoices the family has and the next one to send; or that nothing is planned yet. */
function Parts({ wedding, payments, onAdd }: PartsProps) {
  if (payments.milestones.length === 0) {
    return (
      <EmptyState
        {...NONE}
        action={onAdd ? { label: "Add a milestone", onPress: onAdd } : undefined}
        testID="payments-none"
      />
    );
  }
  return (
    <>
      <MilestoneCards projectId={wedding.id} payments={payments} />
      <Columns ratios={[2, 1]} gap={4.5} align="start">
        <SentInvoices projectId={wedding.id} payments={payments} />
        <NextInvoice wedding={wedding} payments={payments} />
      </Columns>
    </>
  );
}

/** What the client pays AMPM. */
function FromClient({ wedding }: WeddingOf) {
  const { client } = usePaymentPermissions(wedding);
  const payments = useWeddingPayments(wedding.id);
  const [isAdding, setIsAdding] = useState(false);
  if (payments.isPending) return <PaymentsLoading />;
  if (!payments.data) {
    const retry = (): void => void payments.refetch();
    return <SectionError title="Payments" error={payments.error} onRetry={retry} />;
  }
  const { milestones, cancelled, totals } = payments.data;
  const isNone = milestones.length === 0;
  const hasRoom = milestones.length < MAX_PAYMENT_MILESTONES;
  const add = client.canAdd && hasRoom ? () => setIsAdding(true) : undefined;
  return (
    <>
      <Heading
        words={isNone ? "What the family pays AMPM." : `${totalsWords(totals)}.`}
        onAdd={isNone ? undefined : add}
      />
      <Parts wedding={wedding} payments={payments.data} onAdd={add} />
      <CancelledInvoices invoices={cancelled} />
      <MilestoneSheet
        projectId={wedding.id}
        target={isAdding ? "new" : null}
        onClose={() => setIsAdding(false)}
      />
    </>
  );
}

/**
 * A wedding's payments (TW-81, TW-82, Admin-Invoices, D-325): what its client pays in parts, each with its invoice,
 * and apart from that what its hotels and vendors ask AMPM for, which no client reads. Each half is there for those
 * who may read it.
 *
 *   <WeddingPayments wedding={wedding} />
 */
export function WeddingPayments({ wedding }: WeddingOf) {
  const { canOpen, client, bills } = usePaymentPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <PaymentsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Payments aren’t part of your role" />;
  return (
    <Stack gap={4.5} testID="wedding-payments">
      {client.canRead ? (
        <FromClient wedding={wedding} />
      ) : (
        <Heading words="What AMPM is asked to pay for this wedding." onAdd={undefined} />
      )}
      {bills.reads.length > 0 ? <BillsPanel wedding={wedding} /> : null}
    </Stack>
  );
}
