import {
  formatDay,
  type PaymentMethod,
  type PaymentPurpose,
  type PortalPlan,
  type SubscriptionClientView,
  type SubscriptionStatus,
} from "@ampm/core";
import type { CalloutKind, StatusTone } from "@ampm/ui";

/** The plan's status as the client reads it: plain words, never the staff labels (D-217). */
const CHIP: Readonly<Record<SubscriptionStatus, { label: string; tone: StatusTone }>> = {
  trial: { label: "Trial", tone: "success" },
  pending_payment: { label: "Awaiting payment", tone: "neutral" },
  active: { label: "Active", tone: "success" },
  expiring: { label: "Ends soon", tone: "warning" },
  expired: { label: "Ended", tone: "neutral" },
  suspended: { label: "Paused", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function planChip(status: SubscriptionStatus): { label: string; tone: StatusTone } {
  return CHIP[status];
}

/** When the term ends, in words: "Runs to 31 December 2027", or "Ended on …" once it has. */
export function planTermLine(term: SubscriptionClientView): string {
  if (!term.endsAt) return "No end date";
  const day = formatDay(term.endsAt);
  return term.status === "expired" || term.status === "cancelled"
    ? `Ended on ${day}`
    : `Runs to ${day}`;
}

export interface PlanNotice {
  readonly kind: CalloutKind;
  readonly title: string;
  readonly body: string;
}

const ended = (term: SubscriptionClientView): string =>
  term.endsAt ? `Your plan ended on ${formatDay(term.endsAt)}` : "Your plan has ended";

/**
 * The banner the plan needs, if any (CP-01, CP-11 "States", D-217): a renewal waiting, an ending or
 * ended term with Renew, or a plan AMPM paused or cancelled. A running plan needs none.
 */
export function planNotice(plan: PortalPlan): PlanNotice | null {
  const { current, next } = plan;
  if (next?.startsAt) {
    const until = next.endsAt ? ` and runs to ${formatDay(next.endsAt)}` : "";
    return {
      kind: "success",
      title: "Your plan is renewed",
      body: `The new term starts on ${formatDay(next.startsAt)}${until}.`,
    };
  }
  if (!current) return null;
  return STATUS_NOTICE[current.status]?.(current) ?? null;
}

const STATUS_NOTICE: Partial<
  Record<SubscriptionStatus, (term: SubscriptionClientView) => PlanNotice>
> = {
  expiring: (term) => ({
    kind: "warning",
    title: term.endsAt ? `Your plan ends on ${formatDay(term.endsAt)}` : "Your plan ends soon",
    body: "Renew now and the new term starts when this one ends, so you lose no days.",
  }),
  expired: (term) => ({
    kind: "warning",
    title: ended(term),
    body: "Your saved hotels are kept. Renew to search every hotel again.",
  }),
  suspended: () => ({
    kind: "info",
    title: "Your plan is paused",
    body: "AMPM has paused it for now. Your saved hotels are kept; talk to AMPM to resume it.",
  }),
  cancelled: () => ({
    kind: "info",
    title: "Your plan was cancelled",
    body: "Your saved hotels and requests are kept. Choose a plan to start again.",
  }),
};

const PURPOSE: Readonly<Record<PaymentPurpose, string>> = {
  subscription: "Plan",
  service_fee: "Service fee",
  milestone: "Milestone",
  vendor_payment: "Payment",
  hotel_payment: "Payment",
  refund: "Refund",
};
const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "Paid online",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};

/** One receipt's line under its amount: what it paid for, how and when ("Plan · Paid online · 8 NOV 2026"). */
export function receiptLine(purpose: PaymentPurpose, method: PaymentMethod, paidAt: string | null) {
  const when = paidAt ? formatDay(paidAt, { style: "data" }) : "Date to follow";
  return `${PURPOSE[purpose]} · ${METHOD[method]} · ${when}`;
}
