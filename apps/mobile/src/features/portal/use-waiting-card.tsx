import type { ReactNode } from "react";

import { useClientPayments } from "@ampm/api-client";
import type { ClientApproval, ClientWeddingView, MeResponse } from "@ampm/core";

import {
  useApprovalsToAnswer,
  useWaitingApprovals,
} from "@/features/approvals/use-waiting-approvals";
import { useFamilyWorks } from "@/features/family-vendors/use-family-works";
import { useRequestToAnswer } from "@/features/requests/use-request-to-answer";

import { ApprovalStepCard } from "./approval-step-card";
import { needsAnswer, nextStep } from "./next-step";
import { NextStepCard, StepCard } from "./next-step-card";
import { hasHotelAssistance } from "./portal.format";
import { RequestStepCard } from "./request-step-card";
import { useAgreementStep } from "./use-agreement-step";
import { useEnquiryStatus } from "./use-enquiry-status";
import { useYourHotels } from "./use-your-hotels";
import { isPaymentFirst, paymentStep, vendorStep, type WaitingStep } from "./waiting-steps.format";

interface WeddingSteps {
  /** Their payments are still being read, so nobody knows yet what comes first. */
  readonly isPending: boolean;
  /** An invoice AMPM waits for them to pay. */
  readonly payment: WaitingStep | null;
  /** Whether it is due by the day their soonest answer is wanted. */
  readonly isPaymentFirst: boolean;
  /** An agreement, then vendors to choose from: asked for only where nothing before them waits. */
  readonly other: WaitingStep | null;
}

/** What waits for the family of a wedding beside their yes and their reply. Nothing while it is on hold. */
function useWeddingSteps(
  wedding: ClientWeddingView,
  soonest: ClientApproval | undefined,
  isLast: boolean,
): WeddingSteps {
  const isUnderWay = wedding.status !== "on_hold";
  const payments = useClientPayments(wedding.id, { enabled: isUnderWay });
  const agreement = useAgreementStep({ enabled: isUnderWay && isLast });
  // No wedding, no question: the hook asks nothing about an empty id.
  const { works } = useFamilyWorks(isUnderWay && isLast ? wedding.id : "");
  if (!isUnderWay) return { isPending: false, payment: null, isPaymentFirst: false, other: null };
  const now = new Date();
  const milestones = payments.data?.milestones ?? [];
  return {
    isPending: payments.isPending,
    payment: paymentStep(milestones, now),
    isPaymentFirst: soonest !== undefined && isPaymentFirst(milestones, soonest.answerBy),
    other: isLast ? (agreement ?? vendorStep(works ?? [], wedding, now)) : null,
  };
}

export interface WaitingCard {
  readonly isPending: boolean;
  /** The gold card; null when nothing waits for them. */
  readonly card: (className?: string) => ReactNode;
}

/**
 * The one thing that needs their own answer (CP-20): an invoice due before any answer is, what AMPM asked the wedding's
 * family to approve, the soonest first, then what it asked about a request of theirs, an invoice to pay, an agreement to
 * accept, a vendor to choose, or a proposal on an enquiry that isn't part of the wedding. Null when nothing does.
 *
 *   const { isPending, card } = useWaitingCard(me, wedding);
 */
export function useWaitingCard(me: MeResponse, wedding: ClientWeddingView): WaitingCard {
  const { saved, enquiries, isPending } = useYourHotels(hasHotelAssistance(me));
  const { isDue } = useEnquiryStatus();
  const now = new Date();
  const step = nextStep(saved, enquiries, false, now, (enquiry) => !isDue(enquiry, now));
  const isAsking = useWaitingApprovals().isPending;
  const approvals = useApprovalsToAnswer();
  const request = useRequestToAnswer();
  const isLast = !isAsking && approvals.length === 0 && request === null;
  const steps = useWeddingSteps(wedding, approvals[0], isLast);
  const card = (className?: string): ReactNode => {
    const { payment, other } = steps;
    if (payment && steps.isPaymentFirst) return <StepCard {...{ ...payment, className }} />;
    // Not one card and then another in its place, under the thumb that goes to it.
    if (approvals.length > 0 && steps.isPending) return null;
    if (approvals.length > 0) return <ApprovalStepCard {...{ approvals, className }} />;
    if (request) return <RequestStepCard {...{ ...request, className }} />;
    const waiting = isLast ? (payment ?? other) : null;
    if (waiting) return <StepCard {...{ ...waiting, className }} />;
    return step && needsAnswer(step, now) ? <NextStepCard {...{ step, className }} /> : null;
  };
  return { isPending, card };
}
