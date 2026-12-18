import {
  formatDay,
  type ReconciliationItemKind,
  type ReconciliationItemStatus,
  type ReconciliationItemView,
  type ReconciliationSummary,
  type SettlementLineType,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { paymentAmountLabel, paymentStatusLabel } from "../accounts/payments.format";

/* What TW-80's reconciliation shows Finance (D-239): the kinds of finding, in Finance's words. */

export type KindFilter = ReconciliationItemKind | "all";

const KIND_LABEL: Record<ReconciliationItemKind, string> = {
  not_in_ampm: "Not in AMPM",
  differs: "Differs",
  not_settled: "Not settled",
};

const KIND_HELP: Record<ReconciliationItemKind, string> = {
  not_in_ampm: "The gateway settled money AMPM has no payment for.",
  differs: "The settlement and AMPM's payment disagree on amount or status.",
  not_settled: "AMPM recorded the payment but the gateway has not settled it.",
};

const LINE_TYPE_LABEL: Record<SettlementLineType, string> = {
  payment: "Payment",
  refund: "Refund",
  transfer: "Transfer",
  adjustment: "Adjustment",
  other: "Other",
};

export const STATUS_OPTIONS: readonly { value: ReconciliationItemStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "cleared", label: "Cleared" },
];

export const KIND_OPTIONS: readonly { value: KindFilter; label: string }[] = [
  { value: "all", label: "Every kind" },
  { value: "not_in_ampm", label: KIND_LABEL.not_in_ampm },
  { value: "differs", label: KIND_LABEL.differs },
  { value: "not_settled", label: KIND_LABEL.not_settled },
];

export function isReconciliationStatus(value: string): value is ReconciliationItemStatus {
  return STATUS_OPTIONS.some((option) => option.value === value);
}

export function kindLabel(kind: ReconciliationItemKind): string {
  return KIND_LABEL[kind];
}

export function kindHelp(kind: ReconciliationItemKind): string {
  return KIND_HELP[kind];
}

/** Open findings call for Finance; a resolved or cleared one is history. */
export function itemTone(item: Pick<ReconciliationItemView, "status" | "kind">): StatusTone {
  if (item.status !== "open") return "neutral";
  return item.kind === "differs" ? "danger" : "warning";
}

/** Whose money it is: the account, else what the gateway called it. */
export function itemTitle(item: ReconciliationItemView): string {
  if (item.payment) return item.payment.accountName;
  if (item.line) return `${LINE_TYPE_LABEL[item.line.lineType]} with no AMPM payment`;
  return "Unknown";
}

/** The two sides as data: "Settled ₹4,500.00 · AMPM ₹4,999.00 Succeeded". */
export function itemAmounts(item: ReconciliationItemView): string {
  const parts: string[] = [];
  if (item.line) parts.push(`Settled ${paymentAmountLabel(item.line.amount)}`);
  if (item.payment) {
    const status = paymentStatusLabel(item.payment.status);
    parts.push(`AMPM ${paymentAmountLabel(item.payment.amount)} ${status}`);
  }
  return parts.join(" · ");
}

/** The reference Finance looks up at the gateway: the order, else the transaction. */
export function itemReference(item: ReconciliationItemView): string {
  const order = item.line?.orderId ?? item.payment?.providerRef ?? null;
  if (order) return `Order ${order}`;
  return item.line ? `Transaction ${item.line.entityId}` : "No reference";
}

/** When it was found, or how it ended. */
export function itemWhen(item: ReconciliationItemView): string {
  if (item.status === "open") return `Found ${formatDay(item.detectedAt, { style: "data" })}`;
  const day = item.resolvedAt ? formatDay(item.resolvedAt, { style: "data" }) : "";
  if (item.status === "cleared") return `Cleared ${day}`.trim();
  return `Resolved ${day}${item.resolvedByName ? ` by ${item.resolvedByName}` : ""}`.trim();
}

/** "12 of 14 lines matched in the last 30 days", or that no report has come in. */
export function matchedCaption(summary: ReconciliationSummary): string {
  if (summary.linesLast30Days === 0) return "No settlement lines in the last 30 days";
  return `${summary.matchedLast30Days} of ${summary.linesLast30Days} lines matched in 30 days`;
}

export function latestReportLabel(summary: ReconciliationSummary): string {
  if (!summary.latestReportDate) return "No settlement report yet";
  return `Latest report ${formatDay(summary.latestReportDate, { style: "data" })}`;
}

export function policyCaption(summary: ReconciliationSummary): string {
  const { notSettledAfterDays, lookbackDays } = summary.policy;
  return `Runs daily over the last ${lookbackDays} days; flags payments not settled after ${notSettledAfterDays} days.`;
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The toast after Run now: "3 new lines, 1 new finding". */
export function runToast(result: {
  newLines: number;
  newItems: number;
  failedDays: number;
}): string {
  const found = `${count(result.newLines, "new line", "new lines")}, ${count(result.newItems, "new finding", "new findings")}`;
  if (result.failedDays === 0) return found;
  return `${found}; ${count(result.failedDays, "day", "days")} could not be read`;
}
