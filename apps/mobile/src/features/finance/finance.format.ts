import {
  clientAmount,
  formatDay,
  type PaymentFinanceView,
  type SubscriptionReportRow,
  type SubscriptionStatus,
} from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { subscriptionStatusLabel } from "../accounts/accounts.format";
import { paymentMethodLabel, paymentStatusLabel } from "../accounts/payments.format";

/**
 * The report's views: Finance's queue first, then what is running, what is about to lapse (the
 * dashboard's subscriptions card opens it, D-233), then everything.
 */
export type FinanceTab = "awaiting" | "active" | "expiring" | "all";

export const FINANCE_TABS: readonly { readonly value: FinanceTab; readonly label: string }[] = [
  { value: "awaiting", label: "Awaiting payment" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring" },
  { value: "all", label: "All" },
];

const TAB_STATUS: Record<FinanceTab, SubscriptionStatus | undefined> = {
  awaiting: "pending_payment",
  active: "active",
  expiring: "expiring",
  all: undefined,
};

/** The report filter behind a tab: awaiting payment, active, expiring, or no status at all. */
export function financeTabStatus(tab: FinanceTab): SubscriptionStatus | undefined {
  return TAB_STATUS[tab];
}

export function isFinanceTab(value: string): value is FinanceTab {
  return FINANCE_TABS.some((tab) => tab.value === value);
}

/** The tab an address names (`/finance?tab=expiring`), or the awaiting queue for none or an unknown one. */
export function parseFinanceTab(value: string | string[] | undefined): FinanceTab {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && isFinanceTab(first) ? first : "awaiting";
}

/** A day set as data ("15 NOV 2026"), for a table cell or a ledger line. */
export function financeDay(iso: string): string {
  return formatDay(iso, { style: "data" });
}

/** The last payment towards a subscription: "Gateway · Initiated", or that none was made. */
export function lastAttemptLabel(row: SubscriptionReportRow): string {
  if (!row.lastPayment) return "No payment yet";
  const { method, status } = row.lastPayment;
  return `${paymentMethodLabel(method)} · ${paymentStatusLabel(status)}`;
}

/** A screen-reader summary of a report row: whose subscription, which plan, since when. */
export function reportRowSummary(row: SubscriptionReportRow): string {
  const since =
    row.status === "pending_payment"
      ? `awaiting payment since ${financeDay(row.createdAt)}`
      : subscriptionStatusLabel(row.status).toLowerCase();
  return `${row.accountName}, ${row.planName}, ${since}`;
}

/** Whose payment the record sheet takes: "Nisha & Arjun · Hotel Discovery · ₹50,000". */
export function recordingSubject(row: SubscriptionReportRow): string {
  return `${row.accountName} · ${row.planName} · ${formatMoney(clientAmount(row.amount.minor)).text}`;
}

/** A payment's pill: the day it was paid, or its state while it is not ("Initiated"). */
export function paymentPillLabel(payment: PaymentFinanceView): string {
  if (payment.status === "succeeded" && payment.paidAt) {
    return `Paid ${formatDay(payment.paidAt)}`;
  }
  return paymentStatusLabel(payment.status);
}

const EMPTY: Record<FinanceTab, { readonly title: string; readonly description: string }> = {
  awaiting: {
    title: "Nothing awaiting payment",
    description: "A subscription appears here once Sales starts it, until its payment lands.",
  },
  active: {
    title: "No active subscriptions",
    description: "Subscriptions show here once their payment has been received.",
  },
  expiring: {
    title: "Nothing expiring",
    description: "A subscription shows here once it is within its notice period of ending.",
  },
  all: {
    title: "No subscriptions yet",
    description: "Subscriptions appear here once Sales starts one for a client.",
  },
};

/** What an empty tab says. */
export function financeEmptyCopy(tab: FinanceTab): {
  readonly title: string;
  readonly description: string;
} {
  return EMPTY[tab];
}
