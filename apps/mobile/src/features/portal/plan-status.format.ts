import {
  formatDay,
  formatNearDay,
  formatShortDay,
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

const DAY_MS = 86_400_000;

/** A subscription's two ends: all that its days need, for the client's own plan and for the team's view. */
export type PlanTerm = Pick<SubscriptionClientView, "startsAt" | "endsAt">;

/** "29 days left", "1 day left", "ends today"; null for a plan without an end, or one that is over. */
export function daysLeftLabel(term: PlanTerm, now: Date): string | null {
  if (!term.endsAt) return null;
  const left = Date.parse(term.endsAt) - now.getTime();
  if (Number.isNaN(left) || left <= 0) return null;
  const days = Math.floor(left / DAY_MS);
  if (days === 0) return "ends today";
  return days === 1 ? "1 day left" : `${days} days left`;
}

/** "until 5 Dec": the day the plan runs to. */
export function untilLabel(term: SubscriptionClientView, now: Date): string {
  return term.endsAt ? `until ${formatShortDay(term.endsAt, now)}` : "";
}

export interface DaysUsed {
  /** From 0 at the plan's start to 1 at its end. */
  readonly share: number;
  /** "22 of 30 days used". */
  readonly line: string;
}

/** How far into its days a plan is; null when it has no two ends. */
export function daysUsed(term: PlanTerm, now: Date): DaysUsed | null {
  const left = planShareLeft(term, now);
  if (left === null || !term.startsAt || !term.endsAt) return null;
  const whole = Math.round((Date.parse(term.endsAt) - Date.parse(term.startsAt)) / DAY_MS);
  const used = Math.min(whole, Math.max(0, Math.round((1 - left) * whole)));
  return { share: 1 - left, line: `${used} of ${whole} days used` };
}

/** How much of the term is still ahead, 1 at its start and 0 at its end; null when it has no two ends. */
export function planShareLeft(term: PlanTerm, now: Date): number | null {
  if (!term.startsAt || !term.endsAt) return null;
  const whole = Date.parse(term.endsAt) - Date.parse(term.startsAt);
  if (!(whole > 0)) return null;
  const left = Date.parse(term.endsAt) - now.getTime();
  return Math.min(1, Math.max(0, left / whole));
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

/** Why the client's enquiries and proposals can only be read, and what the way out of that is called. */
export interface ReadOnlyNotice extends PlanNotice {
  /** Null where it is AMPM's to lift, not theirs to buy. */
  readonly renew: string | null;
}

const READABLE = "You can still read everything.";

const REOPENS: Partial<Record<SubscriptionStatus, Pick<ReadOnlyNotice, "body" | "renew">>> = {
  expired: {
    body: `${READABLE} Renew to answer a proposal or ask a hotel again.`,
    renew: "Renew your plan",
  },
  cancelled: {
    body: `${READABLE} Choose a plan to answer a proposal or ask a hotel again.`,
    renew: "See plans",
  },
  suspended: { body: `${READABLE} Talk to AMPM to open it again.`, renew: null },
};

/** For when the plan cannot be read, or is not what holds them back. */
const HELD_BACK: ReadOnlyNotice = {
  kind: "info",
  title: "Nothing can change here just now",
  body: `${READABLE} Your plan says what is open to you.`,
  renew: "See plans",
};

/**
 * What a page of their enquiries says while the server takes no change from them (permission-matrix §3):
 * the plan's own title, what stays, and what opens the rest again.
 *
 * @example
 * readOnlyNotice(plan.current).title; // "Your plan ended on 6 Dec 2026"
 */
export function readOnlyNotice(term: SubscriptionClientView | null | undefined): ReadOnlyNotice {
  const notice = term ? STATUS_NOTICE[term.status]?.(term) : undefined;
  const reopens = term ? REOPENS[term.status] : undefined;
  return notice && reopens ? { ...notice, ...reopens } : HELD_BACK;
}

/** What the page says once a plan is over, and how the client opens it again, if they can. */
export interface EndedWords {
  readonly title: string;
  readonly line: string;
  /** The ivory card's words; null for a plan AMPM paused, which is AMPM's to open. */
  readonly again: { readonly title: string; readonly text: string } | null;
}

const KEPT = "Nothing you saved is lost.";
const MONTH_DAYS = 31;
const GIVES_BACK =
  "You get back the hotel pages, the rates, your notes and your comparison, just as you left them.";

const isMonth = ({ startsAt, endsAt }: PlanTerm): boolean =>
  startsAt !== null &&
  endsAt !== null &&
  (Date.parse(endsAt) - Date.parse(startsAt)) / DAY_MS <= MONTH_DAYS;

/** "Your plan has ended", with when, what stays and what opens it again; or that AMPM paused or cancelled it. */
export function endedWords(term: SubscriptionClientView, now: Date): EndedWords {
  if (term.status === "suspended") {
    return {
      title: "Your plan is paused",
      line: `AMPM has paused it for now. ${KEPT} Talk to AMPM to open it again.`,
      again: null,
    };
  }
  if (term.status === "cancelled") {
    return {
      title: "Your plan was cancelled",
      line: KEPT,
      again: { title: "Start again", text: GIVES_BACK },
    };
  }
  return {
    title: "Your plan has ended",
    line: term.endsAt ? `It ended on ${formatNearDay(term.endsAt, now)}. ${KEPT}` : KEPT,
    again: {
      title: isMonth(term) ? "Open it again for a month" : "Open it again",
      text: GIVES_BACK,
    },
  };
}

const PURPOSE: Readonly<Record<PaymentPurpose, string>> = {
  subscription: "Plan",
  service_fee: "Service fee",
  milestone: "Milestone",
  vendor_payment: "Payment",
  hotel_payment: "Payment",
  refund: "Refund",
};
const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "paid online",
  bank_transfer: "bank transfer",
  upi: "UPI",
  cheque: "cheque",
  cash: "cash",
};

/** When and how the plan was paid for: "8 November 2026, UPI". */
export function paidLine(method: PaymentMethod, paidAt: string | null): string {
  const how = method === "gateway" ? "online" : METHOD[method];
  return [paidAt ? formatDay(paidAt) : null, how].filter(Boolean).join(", ");
}

/** One receipt's line under its amount: what it paid for, how and when ("Plan, paid online, 8 Nov 2026"). */
export function receiptLine(purpose: PaymentPurpose, method: PaymentMethod, paidAt: string | null) {
  const when = paidAt ? formatDay(paidAt) : "Date to follow";
  return `${PURPOSE[purpose]}, ${METHOD[method]}, ${when}`;
}
