import { useState, type ReactNode } from "react";

import { useReceivePayment, useWeddingPayments } from "@ampm/api-client";
import type { PaymentMilestone, WeddingPayments, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, InternalPanel, QueryErrorState, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { priceText } from "@/features/wedding-budget/budget.format";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingPaymentsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { InvoiceSheet } from "./invoice-sheet";
import { MilestoneAskSheet } from "./milestone-ask-sheet";
import {
  MilestoneActions,
  MilestoneHeading,
  type MilestoneOpening,
  type StepsProps,
} from "./milestone-heading";
import { MilestoneInvoice } from "./milestone-invoice";
import { MilestoneMoney } from "./milestone-money";
import { MilestoneSheet } from "./milestone-sheet";
import { milestoneRights } from "./milestone-steps";
import { MoneyMovedSheet } from "./money-moved-sheet";
import { MILESTONE_NOT_FOUND, owedOn, THE_REST } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

const SIGN_IN = "Sign in to view this milestone";

interface MilestoneOf {
  readonly wedding: WeddingProjectStaffView;
  readonly milestone: PaymentMilestone;
}

interface OpeningProps extends MilestoneOf {
  readonly opening: MilestoneOpening | null;
  readonly onClose: () => void;
}

const isAsk = (opening: MilestoneOpening | null) =>
  opening !== null && opening !== "edit" && opening !== "invoice" && opening !== "receive"
    ? opening
    : null;

/** What the page's buttons open over it, one at a time. */
function MilestoneSheets({ wedding, milestone, opening, onClose }: OpeningProps) {
  const receive = useReceivePayment(wedding.id, milestone.id);
  const on = { projectId: wedding.id, onClose };
  return (
    <>
      <MilestoneSheet {...on} target={opening === "edit" ? milestone : null} />
      <InvoiceSheet {...on} milestone={opening === "invoice" ? milestone : null} />
      <MilestoneAskSheet {...on} milestone={milestone} ask={isAsk(opening)} />
      <MoneyMovedSheet
        isOpen={opening === "receive"}
        onClose={onClose}
        title="Write down a payment"
        about={`What reached AMPM’s bank for “${milestone.name}”. The family hears that AMPM has it.`}
        left={owedOn(milestone)}
        overWords="Write it down if that is what came. The rest of it stays on this milestone."
        write={receive}
        said="The payment is written down"
        testID="receive-sheet"
      />
    </>
  );
}

/** What only the team reads of the invoice. */
function InvoiceNotes({ notes }: { readonly notes: string | null }) {
  if (notes === null) return null;
  return (
    <InternalPanel className="gap-2 md:p-6" testID="milestone-notes">
      <Text variant="label">Notes on the invoice</Text>
      <Text className="text-md">{notes}</Text>
    </InternalPanel>
  );
}

/** Its amount heads the page, with what it is for and what comes next. */
function MilestoneHead({ wedding, ...steps }: { wedding: WeddingProjectStaffView } & StepsProps) {
  const { amount, name } = steps.milestone;
  return (
    <WeddingHead
      wedding={wedding}
      section="payments"
      record={amount ? priceText(amount) : THE_REST}
      line={name}
      actions={<MilestoneActions {...steps} />}
    />
  );
}

interface LoadedProps extends MilestoneOf {
  readonly place: string;
}

function LoadedMilestone({ wedding, milestone, place }: LoadedProps) {
  const [opening, setOpening] = useState<MilestoneOpening | null>(null);
  const { client } = usePaymentPermissions(wedding);
  const rights = milestoneRights(milestone, client, new Date());
  const on = { projectId: wedding.id, milestone, rights };
  const steps = { milestone, rights, onOpen: setOpening };
  const { invoice } = milestone;
  return (
    <>
      <MilestoneHead {...steps} wedding={wedding} />
      <PageColumns
        look="close"
        ratio={1.5}
        isSideFirst={invoice?.status === "draft"}
        main={
          <>
            <MilestoneHeading {...steps} place={place} />
            <MilestoneMoney {...on} onReceive={() => setOpening("receive")} />
          </>
        }
        side={
          <>
            <MilestoneInvoice {...on} onOpen={setOpening} />
            <InvoiceNotes notes={invoice?.internalNotes ?? null} />
          </>
        }
      />
      <MilestoneSheets
        wedding={wedding}
        milestone={milestone}
        opening={opening}
        onClose={() => setOpening(null)}
      />
    </>
  );
}

/** "Milestone 3 of 5", as the family's own page counts them. */
const placeOf = ({ milestones }: WeddingPayments, milestoneId: string): string =>
  `Milestone ${milestones.findIndex(({ id }) => id === milestoneId) + 1} of ${milestones.length}`;

interface BodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly milestoneId: string;
}

function MilestoneBody({ wedding, milestoneId }: BodyProps) {
  const payments = useWeddingPayments(wedding.id);
  const goToSignIn = useGoToSignIn();
  const milestone = payments.data?.milestones.find(({ id }) => id === milestoneId);
  if (payments.data && milestone) {
    const place = placeOf(payments.data, milestoneId);
    return <LoadedMilestone wedding={wedding} milestone={milestone} place={place} />;
  }
  return (
    <>
      <WeddingHead wedding={wedding} section="payments" record="Milestone" />
      {payments.data ? (
        <EmptyState icon="rupee" {...MILESTONE_NOT_FOUND} testID="milestone-none" />
      ) : null}
      {payments.isPending ? <PartLoading testID="milestone-loading" /> : null}
      {payments.isError && !payments.data ? (
        <QueryErrorState
          error={payments.error}
          onRetry={() => void payments.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: SIGN_IN }}
          notFound={MILESTONE_NOT_FOUND}
        />
      ) : null}
    </>
  );
}

export interface MilestoneScreenProps {
  readonly projectId: string;
  readonly milestoneId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One part of what a wedding's client pays (TW-81, TW-82, D-325), headed by its amount: how much and by when, its invoice with its file,
 * what they have paid on it, and what comes next. One that is not this person's, or that does not exist, reads the
 * same.
 *
 *   <MilestoneScreen projectId={projectId} milestoneId={milestoneId} tabBar={<AppTabBar />} />
 */
export function MilestoneScreen({ projectId, milestoneId, tabBar }: MilestoneScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="payments"
      title="Milestone"
      home={weddingPaymentsHref(projectId)}
      backLabel="Back to the payments"
      signIn={SIGN_IN}
      notFound={MILESTONE_NOT_FOUND}
      tabBar={tabBar}
      testID="milestone"
      hasOwnHead
    >
      {(wedding) => <MilestoneBody wedding={wedding} milestoneId={milestoneId} />}
    </WeddingPartScreen>
  );
}
