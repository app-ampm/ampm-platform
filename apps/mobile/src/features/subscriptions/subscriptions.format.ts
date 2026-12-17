import {
  formatDay,
  type ActivationSource,
  type SubscriptionHistoryEntry,
  type SubscriptionStatus,
} from "@ampm/core";

import { subscriptionStatusLabel } from "@/features/accounts/accounts.format";

/**
 * What each status means and what the client sees in it (TW-14 "States", permission-matrix §3): a
 * paid or trial plan opens its modules; a lapsed one (ended, paused, cancelled) keeps only read-only
 * access to what the client saved; an unpaid order opens nothing.
 */
const STATUS_NOTES: Readonly<Record<SubscriptionStatus, string>> = {
  trial: "On trial. The client can open the plan until the trial ends.",
  pending_payment: "Waiting for payment. The client sees nothing of the plan until it is paid.",
  active: "Active. The client can open everything the plan includes.",
  expiring: "Ends soon. The client still has the plan, and has been told it ends soon.",
  expired: "Ended. The client keeps read-only access to what they saved; a renewal is a new plan.",
  suspended: "Paused by AMPM. The client keeps read-only access until the plan is resumed.",
  cancelled: "Cancelled. The client keeps read-only access to what they saved.",
};

/** The status explained for the staff reader, with what the client sees. */
export function subscriptionStatusNote(status: SubscriptionStatus): string {
  return STATUS_NOTES[status];
}

/** How the plan was activated, or that it has not been yet. */
export function activationSourceLabel(source: ActivationSource | null): string {
  if (source === "gateway_webhook") return "Paid online";
  if (source === "manual") return "Payment recorded by staff";
  return "Not activated yet";
}

/** A day of the term, or a dash when there is none yet ("Not set"). */
export function termDay(iso: string | null): string {
  return iso ? formatDay(iso) : "Not set";
}

function statusTitle(from: SubscriptionStatus | null, to: SubscriptionStatus | null): string {
  if (to === "suspended") return "Paused";
  if (to === "cancelled") return "Cancelled";
  if (to === "expiring") return "Marked as ending soon";
  if (to === "expired") return "Ended";
  if (to === "active")
    return from === "suspended" ? "Resumed" : from === "expiring" ? "Active again" : "Activated";
  return to ? `Moved to ${subscriptionStatusLabel(to)}` : "Updated";
}

/** One history entry's title: what happened, in a few words. */
export function historyTitle(entry: SubscriptionHistoryEntry): string {
  if (entry.kind === "created") return "Ordered";
  if (entry.kind === "extended")
    return entry.endsAt ? `Extended to ${formatDay(entry.endsAt)}` : "Extended";
  if (entry.kind === "status") return statusTitle(entry.fromStatus, entry.toStatus);
  return "Updated";
}

/** Who did it and when: a staff member by name, the client, or AMPM's own schedule. */
export function historyByline(entry: SubscriptionHistoryEntry): string {
  const who =
    entry.by === "staff"
      ? (entry.actorName ?? "Staff")
      : entry.by === "client"
        ? "The client"
        : "AMPM, automatically";
  return `${who} · ${formatDay(entry.occurredAt)}`;
}

/** A reason is 3 to 255 characters (the API's rule); the message, or undefined when it is fine. */
export function reasonError(reason: string): string | undefined {
  const length = reason.trim().length;
  if (length < 3) return "Give a reason of at least 3 characters.";
  return length > 255 ? "Keep the reason under 255 characters." : undefined;
}

/** Whole days from 1 to 365; the message, or undefined when it is fine. */
export function daysError(days: string): string | undefined {
  const value = Number(days.trim());
  if (!/^\d+$/.test(days.trim()) || value < 1 || value > 365)
    return "Enter whole days from 1 to 365.";
  return undefined;
}
