import {
  coupleSubtitle,
  formatDay,
  type ActivationSource,
  type ClientAccountStatus,
  type ManualPaymentRequest,
  type SubscriptionStatus,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/** The payment methods Finance can record a manual transfer with (the manual subset, never "gateway"). */
export type ManualPaymentMethod = ManualPaymentRequest["method"];

const PAYMENT_METHOD_LABEL: Record<ManualPaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};
export const PAYMENT_METHODS: readonly ManualPaymentMethod[] = [
  "bank_transfer",
  "upi",
  "cheque",
  "cash",
];
export function paymentMethodLabel(method: ManualPaymentMethod): string {
  return PAYMENT_METHOD_LABEL[method];
}

/* Presentation helpers for the staff client-accounts workspace (Module B, feature 8.2/8.3). */

const ACCOUNT_STATUS_LABEL: Record<ClientAccountStatus, string> = {
  prospect: "Prospect",
  active: "Active",
  suspended: "Suspended",
  closed: "Closed",
};
const ACCOUNT_STATUS_TONE: Record<ClientAccountStatus, StatusTone> = {
  prospect: "neutral",
  active: "success",
  suspended: "warning",
  closed: "neutral",
};

export function accountStatusLabel(status: ClientAccountStatus): string {
  return ACCOUNT_STATUS_LABEL[status];
}
export function accountStatusTone(status: ClientAccountStatus): StatusTone {
  return ACCOUNT_STATUS_TONE[status];
}

const SUBSCRIPTION_STATUS_LABEL: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  pending_payment: "Not paid yet",
  active: "Open",
  expiring: "Ends soon",
  expired: "Ended",
  suspended: "Paused",
  cancelled: "Cancelled",
};
const SUBSCRIPTION_STATUS_TONE: Record<SubscriptionStatus, StatusTone> = {
  trial: "neutral",
  pending_payment: "warning",
  active: "success",
  expiring: "warning",
  expired: "neutral",
  suspended: "warning",
  cancelled: "neutral",
};

export function subscriptionStatusLabel(status: SubscriptionStatus): string {
  return SUBSCRIPTION_STATUS_LABEL[status];
}
export function subscriptionStatusTone(status: SubscriptionStatus): StatusTone {
  return SUBSCRIPTION_STATUS_TONE[status];
}

/** How the plan was activated, or that it has not been yet. */
export function activationSourceLabel(source: ActivationSource | null): string {
  if (source === "gateway_webhook") return "Paid online";
  if (source === "manual") return "Recorded by the team";
  return "Not activated yet";
}

/** The account's creation day, set as data ("3 Nov 2026"), for a list row's meta line. */
export function accountCreatedLabel(createdAt: string): string {
  return `Added ${accountDay(createdAt)}`;
}

/** A day set as data ("3 Nov 2026"), for a table cell or a detail row. */
export function accountDay(iso: string): string {
  return formatDay(iso);
}

/** A screen-reader summary of one account row. */
export function accountRowSummary(name: string, status: ClientAccountStatus): string {
  return `${name}, ${accountStatusLabel(status).toLowerCase()}`;
}

/** A demo account (sales demos and tests) reads apart from a paying client's. */
function accountTypeLabel(isDemo: boolean): string {
  return isDemo ? "demo" : "client";
}

/**
 * The line under a client's name (Admin-Account): the couple when the title is not already theirs, and
 * since when they are a client, or a demo: "Priya & Arjun, client since 1 Nov 2026".
 */
export function accountFactsLine(account: {
  readonly isDemo: boolean;
  readonly name: string;
  readonly coupleNames: string | null;
  readonly createdAt: string;
}): string {
  const couple = coupleSubtitle(account);
  const since = `${accountTypeLabel(account.isDemo)} since ${accountDay(account.createdAt)}`;
  return couple ? `${couple}, ${since}` : `${since.charAt(0).toUpperCase()}${since.slice(1)}`;
}

/** What Convert and a granted demo record for the person themselves, when nobody named a relation. */
const OWN_RELATIONS: readonly string[] = ["primary_contact", "self"];

/**
 * Who a contact is to the wedding, in words: what staff typed, or "Main contact" for the one
 * recorded without asking.
 *
 * @example
 * relationLabel("primary_contact"); // "Main contact"
 */
export function relationLabel(relation: string): string {
  return OWN_RELATIONS.includes(relation) ? "Main contact" : relation;
}
