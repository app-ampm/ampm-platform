import type { ClientWeddingView, FamilyMilestone, ServiceAgreementClientView } from "@ampm/core";
import { formatShortDay, isPaymentLate } from "@ampm/core";
import type { Href } from "expo-router";

import { needsReader, type FamilyWork } from "@/features/family-vendors/family-works";
import { chooseTitle, forLine, workWords } from "@/features/family-vendors/family-vendors.format";
import { waitingPayment } from "@/features/own-weddings/family-money";
import { leftToPay, priceText } from "@/features/own-weddings/family-payment.format";
import {
  chooseVendorHref,
  familyVendorHref,
  paymentHref,
} from "@/features/own-weddings/own-wedding.format";

/*
 * What the home's gold card says when nothing waits for the family's yes or their reply (CP-20, D-344): an agreement
 * to accept, an invoice to pay, a vendor to choose. No fetching.
 */

/** The words of the home's gold card, and what it opens. */
export interface WaitingStep {
  readonly label: string;
  readonly title: string;
  readonly body: string;
  readonly button: string;
  readonly href: Href;
}

/** The payment AMPM has sent an invoice for; null while none waits, and once they have said it is paid. */
export function paymentStep(milestones: readonly FamilyMilestone[], now: Date): WaitingStep | null {
  const milestone = waitingPayment(milestones);
  const left = milestone && !milestone.saidPaidAt ? leftToPay(milestone) : null;
  if (!milestone || !left) return null;
  const { id, name, dueDate } = milestone;
  const due = isPaymentLate(milestone, now) ? "Was due" : "Due";
  return {
    label: dueDate ? `${due} ${formatShortDay(dueDate, now)}` : "To pay",
    title: `${priceText(left)} to pay`,
    body: `${name}. Pay it by bank transfer, then tell us.`,
    button: "How to pay it",
    href: paymentHref(id),
  };
}

/**
 * Whether the invoice that waits is due by the day their soonest answer is wanted: then paying it comes first.
 *
 * @example
 * isPaymentFirst(milestones, "2026-12-31"); // true for one due on 24 December
 */
export function isPaymentFirst(milestones: readonly FamilyMilestone[], answerBy: string): boolean {
  const dueDate = waitingPayment(milestones)?.dueDate;
  return dueDate != null && dueDate <= answerBy;
}

const more = (others: number): string => {
  if (others === 0) return "";
  return others === 1 ? " One more waits after it." : ` ${others} more wait after it.`;
};

/**
 * The work AMPM has offered to do for a fee, until they accept it: the soonest sent, and how many wait behind it.
 *
 * @example
 * agreementStep(agreements)?.title; // "Full management"
 */
export function agreementStep(
  agreements: readonly Pick<ServiceAgreementClientView, "status" | "serviceName" | "fee">[],
): WaitingStep | null {
  const [first, ...others] = agreements.filter(({ status }) => status === "sent");
  if (!first) return null;
  return {
    label: "Needs your yes",
    title: first.serviceName,
    body: `What we’d do for you, for ${priceText(first.fee)}. Read it, then accept it.${more(others.length)}`,
    button: "Read the agreement",
    href: "/portal/plan",
  };
}

/** The kind of work they were sent vendors for and have chosen nobody for: the first that is theirs to choose. */
export function vendorStep(
  works: readonly FamilyWork[],
  { id }: Pick<ClientWeddingView, "id">,
  now: Date,
): WaitingStep | null {
  const [work, ...others] = works.filter((one) => one.standing === "choose" && needsReader(one));
  const [only, second] = work?.open ?? [];
  if (!work || !only) return null;
  // The same work may be settled for another function, so it says which this one is for.
  const at = work.function ? `${forLine(work, now)}. ` : "";
  return {
    label: "Yours to choose",
    title: chooseTitle(work),
    body: `${at}${workWords(work, now).line}.${more(others.length)}`,
    button: second ? "Look at them" : "Look at this one",
    href: second ? chooseVendorHref(id, work.key) : familyVendorHref(id, only.option.id),
  };
}
