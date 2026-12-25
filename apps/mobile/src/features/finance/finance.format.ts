import {
  clientAmount,
  formatDay,
  formatShortDay,
  type PaymentFinanceView,
  type PaymentMethod,
  type PaymentPurpose,
  type PaymentStatus,
  type SubscriptionReportRow,
  type SubscriptionStatus,
} from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { paymentMethodLabel, subscriptionStatusLabel } from "../accounts/accounts.format";
import { paymentAmountLabel, paymentReferenceLabel } from "../accounts/payments.format";
import type { FinanceTab } from "./finance-tab";

const TAB_STATUS: Record<FinanceTab, SubscriptionStatus | undefined> = {
  awaiting: "pending_payment",
  active: "active",
  expiring: "expiring",
  all: undefined,
};

/** The report filter behind a view, or no status at all for every plan. */
export function financeTabStatus(tab: FinanceTab): SubscriptionStatus | undefined {
  return TAB_STATUS[tab];
}

/** A day in a table's cell: "15 Nov", with its year when it is far off or in an earlier one. */
export function financeDay(iso: string, now: Date): string {
  return formatShortDay(iso, now);
}

/** How someone paid, or tried to: "online", "bank transfer", "UPI". */
export function paidWithLabel(method: PaymentMethod): string {
  if (method === "gateway") return "online";
  const label = paymentMethodLabel(method);
  return method === "upi" ? label : label.toLowerCase();
}

const STATE_LABEL: Record<PaymentStatus, string> = {
  initiated: "Not finished",
  pending: "Waiting",
  succeeded: "Paid",
  failed: "Didn’t go through",
  refunded: "Paid back",
  cancelled: "Cancelled",
};

/** Where a payment stands, in a word or two. */
export function paymentStateLabel(status: PaymentStatus): string {
  return STATE_LABEL[status];
}

const FOR_LABEL: Record<PaymentPurpose, string> = {
  subscription: "Plan",
  service_fee: "Our fee",
  milestone: "Milestone",
  vendor_payment: "Vendor",
  hotel_payment: "Hotel",
  refund: "Money back",
};

/** What a payment was for, in a word or two. */
export function paymentForLabel(purpose: PaymentPurpose): string {
  return FOR_LABEL[purpose];
}

/** The last payment towards a plan: "Waiting, bank transfer", or that nobody has tried. */
export function lastAttemptLabel(row: SubscriptionReportRow): string {
  if (!row.lastPayment) return "None yet";
  const { method, status } = row.lastPayment;
  return `${paymentStateLabel(status)}, ${paidWithLabel(method)}`;
}

/**
 * What a phone's row says of a plan under whose it is, in the team's new look: which plan and since when it waits, or
 * where it stands.
 *
 * @example
 * planPhoneWords("active", row, now); // { detail: "Hotel Discovery", standing: "Ends 15 Dec" }
 */
export function planPhoneWords(
  tab: FinanceTab,
  row: SubscriptionReportRow,
  now: Date,
): { readonly detail: string; readonly standing?: string } {
  const { planName, createdAt, endsAt, status } = row;
  if (tab === "awaiting") {
    const detail = `${planName}, since ${financeDay(createdAt, now)}`;
    return row.lastPayment
      ? { detail, standing: `Last try: ${lastAttemptLabel(row)}` }
      : { detail };
  }
  if (tab === "all") return { detail: planName, standing: subscriptionStatusLabel(status) };
  return endsAt
    ? { detail: planName, standing: `Ends ${financeDay(endsAt, now)}` }
    : { detail: planName };
}

/** What the money that came in was for and how: "Plan, bank transfer". */
export const paymentForWords = ({ purpose, method }: PaymentFinanceView): string =>
  `${paymentForLabel(purpose)}, ${paidWithLabel(method)}`;

/** A row read as one phrase: whose plan, which one, since when it waits or where it stands. */
export function reportRowSummary(row: SubscriptionReportRow): string {
  const since =
    row.status === "pending_payment"
      ? `not paid since ${formatDay(row.createdAt)}`
      : subscriptionStatusLabel(row.status).toLowerCase();
  return `${row.accountName}, ${row.planName}, ${since}`;
}

/** Whose payment the record sheet takes: the client, the plan and its price, with commas between. */
export function recordingSubject(row: SubscriptionReportRow): string {
  return [row.accountName, row.planName, formatMoney(clientAmount(row.amount.minor)).text].join(
    ", ",
  );
}

/**
 * What Finance matches a payment to the bank's statement by (D-262): "Ref UTR 4021", or that none was
 * kept. None for one paid online, which the payment company sends to the bank in a lump.
 */
export function bankReference(payment: PaymentFinanceView): string | null {
  return payment.method === "gateway" ? null : paymentReferenceLabel(payment);
}

/** A payment read as one phrase: who, how much, how, where it stands, when, and the bank's reference. */
export function paymentSummary(payment: PaymentFinanceView): string {
  const day = formatDay(payment.paidAt ?? payment.createdAt);
  const state = paymentStateLabel(payment.status).toLowerCase();
  const amount = paymentAmountLabel(payment.amount);
  return [
    payment.accountName,
    amount,
    paidWithLabel(payment.method),
    state,
    day,
    bankReference(payment),
  ]
    .filter((part) => part !== null)
    .join(", ");
}

const EMPTY: Record<FinanceTab, { readonly title: string; readonly description: string }> = {
  awaiting: {
    title: "Everyone has paid",
    description: "A plan shows here from the day a client chooses it until their payment arrives.",
  },
  active: {
    title: "No open plans",
    description: "A plan shows here once its payment has arrived.",
  },
  expiring: {
    title: "Nothing ends soon",
    description: "A plan shows here in its last days.",
  },
  all: {
    title: "No plans yet",
    description: "A plan shows here once a client chooses one.",
  },
};

/** What an empty view says. */
export function financeEmptyCopy(tab: FinanceTab): {
  readonly title: string;
  readonly description: string;
} {
  return EMPTY[tab];
}
