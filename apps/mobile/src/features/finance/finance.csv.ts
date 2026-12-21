import type {
  PaymentMethod,
  PaymentStatus,
  SubscriptionReportRow,
  SubscriptionStatus,
} from "@ampm/core";

import { csvText } from "../admin/csv";

/*
 * The subscription report as a CSV snapshot (a header row, one row per subscription). Times are the raw
 * ISO values, precise for a record; the amount is in rupees as a plain number a spreadsheet can sum.
 * Every field is the report row's own (CLIENT-class). No fetching.
 *
 * The words for a status and a method are the file's own, not the screens': people sort and filter these
 * files, so the words in them stay when the screens' change.
 */

const SUBSCRIPTION_STATUS_WORD: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  pending_payment: "Pending payment",
  active: "Active",
  expiring: "Expiring",
  expired: "Expired",
  suspended: "Suspended",
  cancelled: "Cancelled",
};

const METHOD_WORD: Record<PaymentMethod, string> = {
  gateway: "Gateway",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};

const PAYMENT_STATUS_WORD: Record<PaymentStatus, string> = {
  initiated: "Initiated",
  pending: "Pending",
  succeeded: "Succeeded",
  failed: "Failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

const HEADERS = [
  "Account",
  "Plan",
  "Status",
  "Amount (INR)",
  "Created (UTC)",
  "Started (UTC)",
  "Ends (UTC)",
  "Last payment method",
  "Last payment status",
  "Paid (UTC)",
  "Subscription ID",
  "Account ID",
] as const;

/** Paise as rupees with two decimals ("50000.00"), in integer arithmetic so nothing rounds. */
function rupees(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const paise = Math.abs(minor);
  return `${sign}${Math.trunc(paise / 100)}.${String(paise % 100).padStart(2, "0")}`;
}

function csvRow(row: SubscriptionReportRow): readonly string[] {
  return [
    row.accountName,
    row.planName,
    SUBSCRIPTION_STATUS_WORD[row.status],
    rupees(row.amount.minor),
    row.createdAt,
    row.startsAt ?? "",
    row.endsAt ?? "",
    row.lastPayment ? METHOD_WORD[row.lastPayment.method] : "",
    row.lastPayment ? PAYMENT_STATUS_WORD[row.lastPayment.status] : "",
    row.lastPayment?.paidAt ?? "",
    row.subscriptionId,
    row.accountId,
  ];
}

/** The subscriptions as CSV text (CRLF line endings, a header row), ready to download. */
export function subscriptionReportCsv(rows: readonly SubscriptionReportRow[]): string {
  return csvText([HEADERS, ...rows.map(csvRow)]);
}
