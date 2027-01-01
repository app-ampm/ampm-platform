import {
  formatDay,
  formatNearDay,
  type ReconciliationItemKind,
  type ReconciliationItemStatus,
  type ReconciliationItemView,
  type ReconciliationSummary,
  type SettlementLineType,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { paymentAmountLabel } from "../accounts/payments.format";
import { paymentStateLabel } from "./finance.format";

/* The words of Check against the bank (TW-80, D-239): what can be wrong with a payment, in plain words. */

export type KindFilter = ReconciliationItemKind | "all";

const KIND_LABEL: Record<ReconciliationItemKind, string> = {
  not_in_ampm: "Not in AMPM",
  differs: "Doesn’t match",
  not_settled: "Not in the bank yet",
};

const KIND_HELP: Record<ReconciliationItemKind, string> = {
  not_in_ampm: "The payment company sent this money to the bank, but AMPM has no payment for it.",
  differs: "The payment company and AMPM don’t agree on the amount, or on whether it was paid.",
  not_settled: "AMPM has the payment, but the payment company hasn’t sent it to the bank.",
};

const KIND_CAPTION: Record<ReconciliationItemKind, string> = {
  not_in_ampm: "The bank has it, we don’t",
  differs: "The amount or the state is different",
  not_settled: "We have it, the bank doesn’t",
};

const LINE_TYPE_LABEL: Record<SettlementLineType, string> = {
  payment: "Payment",
  refund: "Money back",
  transfer: "Transfer",
  adjustment: "Correction",
  other: "Something else",
};

export const STATUS_OPTIONS: readonly { value: ReconciliationItemStatus; label: string }[] = [
  { value: "open", label: "To look at" },
  { value: "resolved", label: "Sorted" },
  { value: "cleared", label: "Cleared by itself" },
];

export const KIND_OPTIONS: readonly { value: KindFilter; label: string }[] = [
  { value: "all", label: "Anything" },
  { value: "not_in_ampm", label: KIND_LABEL.not_in_ampm },
  { value: "differs", label: KIND_LABEL.differs },
  { value: "not_settled", label: KIND_LABEL.not_settled },
];

export function kindLabel(kind: ReconciliationItemKind): string {
  return KIND_LABEL[kind];
}

export function kindHelp(kind: ReconciliationItemKind): string {
  return KIND_HELP[kind];
}

/** What the count under a kind means, in a line. */
export function kindCaption(kind: ReconciliationItemKind): string {
  return KIND_CAPTION[kind];
}

/** Whether it waits for Finance: money that has not reached the bank waits for the payment company. */
export const isForFinance = (kind: ReconciliationItemKind): boolean => kind !== "not_settled";

/** One still open is somebody's to see to; a sorted or cleared one is history. */
export function itemTone(item: Pick<ReconciliationItemView, "status" | "kind">): StatusTone {
  if (item.status !== "open") return "neutral";
  return isForFinance(item.kind) ? "danger" : "warning";
}

/** Whose money it is: the client, else what the payment company called it. */
export function itemTitle(item: ReconciliationItemView): string {
  if (item.payment) return item.payment.accountName;
  if (item.line) return `${LINE_TYPE_LABEL[item.line.lineType]}, not in AMPM`;
  return "We don’t know whose";
}

/** What the payment company sent to the bank; null when it sent nothing. */
export const inBankWords = ({ line }: ReconciliationItemView): string | null =>
  line ? paymentAmountLabel(line.amount) : null;

/** What AMPM has and where it stands: "₹4,999, paid"; null when it has no payment. */
export const inAmpmWords = ({ payment }: ReconciliationItemView): string | null =>
  payment
    ? `${paymentAmountLabel(payment.amount)}, ${paymentStateLabel(payment.status).toLowerCase()}`
    : null;

/** Both sides in one line: what went to the bank, then what AMPM has and where it stands. */
export function itemAmounts(item: ReconciliationItemView): string {
  const bank = inBankWords(item);
  const ampm = inAmpmWords(item);
  return [bank ? `Sent to the bank: ${bank}` : null, ampm ? `In AMPM: ${ampm}` : null]
    .filter(Boolean)
    .join(". ");
}

/** What a screen reader hears for one: what is wrong, whose it is, both amounts. */
export const itemSummary = (item: ReconciliationItemView): string =>
  `${kindLabel(item.kind)}: ${itemTitle(item)}, ${itemAmounts(item)}`;

/** What Finance looks up with the payment company: the order, else the transaction. */
export function itemReference(item: ReconciliationItemView): string {
  const order = item.line?.orderId ?? item.payment?.providerRef ?? null;
  if (order) return `Order ${order}`;
  return item.line ? `Transaction ${item.line.entityId}` : "No number to look up";
}

/** When it was found, or how it ended. */
export function itemWhen(item: ReconciliationItemView): string {
  if (item.status === "open") return `Found on ${formatNearDay(item.detectedAt, new Date())}`;
  const day = item.resolvedAt ? ` on ${formatNearDay(item.resolvedAt, new Date())}` : "";
  if (item.status === "cleared") return `Cleared${day}`;
  return `Sorted${day}${item.resolvedByName ? ` by ${item.resolvedByName}` : ""}`;
}

/** "12 of 14 payments matched in the last 30 days.", or that there were none to match. */
export function matchedCaption(summary: ReconciliationSummary): string {
  if (summary.linesLast30Days === 0) return "Nothing to match in the last 30 days.";
  return `${summary.matchedLast30Days} of ${summary.linesLast30Days} payments matched in the last 30 days.`;
}

export function latestReportLabel(summary: ReconciliationSummary): string {
  if (!summary.latestReportDate) return "No report from the payment company yet.";
  return `The latest report is from ${formatDay(summary.latestReportDate)}.`;
}

export function policyCaption(summary: ReconciliationSummary): string {
  const { notSettledAfterDays, lookbackDays } = summary.policy;
  return `Every day we check the last ${lookbackDays} days. A payment shows here if it hasn’t reached the bank after ${notSettledAfterDays} days.`;
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The toast after Check now: "3 new payments read, 1 to look at". */
export function runToast(result: {
  newLines: number;
  newItems: number;
  failedDays: number;
}): string {
  const found = `${count(result.newLines, "new payment", "new payments")} read, ${result.newItems} to look at`;
  if (result.failedDays === 0) return found;
  return `${found}. We couldn’t read ${count(result.failedDays, "day", "days")}.`;
}
