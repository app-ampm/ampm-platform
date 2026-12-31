import {
  capitalised,
  clientAmount,
  formatAmount,
  formatDay,
  formatNearDay,
  type PlanPublicView,
  type SubscriptionHistoryEntry,
  type SubscriptionStatus,
  type SubscriptionView,
} from "@ampm/core";

import { subscriptionStatusLabel } from "@/features/accounts/accounts.format";
import { daysLeftLabel, daysUsed, type DaysUsed } from "@/features/portal/plan-status.format";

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

const RUNNING: readonly SubscriptionStatus[] = ["active", "expiring", "trial"];

type Term = Pick<SubscriptionView, "status" | "startsAt" | "endsAt">;

/** Under the page's title: "8 days left" while the plan runs, else where it stands ("Not paid yet", "Ended"). */
export function planStandingLine(term: Term, now: Date): string {
  const left = RUNNING.includes(term.status) ? daysLeftLabel(term, now) : null;
  return left ? capitalised(left) : subscriptionStatusLabel(term.status);
}

/** How far a running plan is into its days; null for one that is unpaid, paused or over. */
export function runningDaysUsed(term: Term, now: Date): DaysUsed | null {
  return RUNNING.includes(term.status) ? daysUsed(term, now) : null;
}

/** What the plan is, as the API sends it: "30 days, ₹50,000". */
export function planOffer(plan: PlanPublicView): string {
  const price = formatAmount(clientAmount(plan.price.minor));
  return `${plan.termDays} ${plan.termDays === 1 ? "day" : "days"}, ${price}`;
}

/** A day of the term, or "Not set" when there is none yet. */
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

/** Who did it: a staff member by name, the client, or the app's own schedule. */
function historyBy(entry: SubscriptionHistoryEntry): string {
  if (entry.by === "staff") return entry.actorName ?? "the team";
  return entry.by === "client" ? "the client" : "the app";
}

/** When, by whom and why: "10 January, by Farah Finance. Cheque bounced". */
export function historyDetail(entry: SubscriptionHistoryEntry, now: Date): string {
  const line = `${formatNearDay(entry.occurredAt, now)}, by ${historyBy(entry)}`;
  return entry.reason ? `${line}. ${entry.reason}` : line;
}

/** Whole days from 1 to 365; the message, or undefined when it is fine. */
export function daysError(days: string): string | undefined {
  const value = Number(days.trim());
  if (!/^\d+$/.test(days.trim()) || value < 1 || value > 365)
    return "Enter whole days from 1 to 365.";
  return undefined;
}
