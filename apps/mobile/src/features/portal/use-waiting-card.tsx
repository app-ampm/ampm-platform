import type { ReactNode } from "react";

import { useClientPayments } from "@ampm/api-client";
import type { ClientWeddingView, MeResponse } from "@ampm/core";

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
import { paymentStep, vendorStep, type WaitingStep } from "./waiting-steps.format";

/**
 * What waits for the family where nothing waits for their yes or their reply: an invoice, an agreement, then vendors to
 * choose from. Asked only then, and for nothing while the wedding is on hold.
 */
function useWeddingStep(wedding: ClientWeddingView, isAsked: boolean): WaitingStep | null {
  const enabled = isAsked && wedding.status !== "on_hold";
  const payments = useClientPayments(wedding.id, { enabled });
  const agreement = useAgreementStep({ enabled });
  // No wedding, no question: the hook asks nothing about an empty id.
  const { works } = useFamilyWorks(enabled ? wedding.id : "");
  if (!enabled) return null;
  const now = new Date();
  return (
    paymentStep(payments.data?.milestones ?? [], now) ??
    agreement ??
    vendorStep(works ?? [], wedding, now)
  );
}

export interface WaitingCard {
  readonly isPending: boolean;
  /** The gold card; null when nothing waits for them. */
  readonly card: (className?: string) => ReactNode;
}

/**
 * The one thing that needs their own answer (CP-20): what AMPM asked the wedding's family to approve, the soonest
 * first, then what it asked about a request of theirs, an invoice to pay, an agreement to accept, a vendor to choose, or
 * a proposal on an enquiry that isn't part of the wedding. Null when nothing does.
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
  const other = useWeddingStep(wedding, !isAsking && approvals.length === 0 && request === null);
  const card = (className?: string): ReactNode => {
    if (approvals.length > 0) return <ApprovalStepCard {...{ approvals, className }} />;
    if (request) return <RequestStepCard {...{ ...request, className }} />;
    if (other) return <StepCard {...{ ...other, className }} />;
    return step && needsAnswer(step, now) ? <NextStepCard {...{ step, className }} /> : null;
  };
  return { isPending, card };
}
