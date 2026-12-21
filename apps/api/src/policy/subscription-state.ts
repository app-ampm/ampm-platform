import type { SubscriptionStatus } from "../generated/prisma/client.js";

/** A subscription as its access is worked out: where it stands and when its term ends. */
export interface SubscriptionTerm {
  readonly status: SubscriptionStatus;
  readonly endsAt: Date | null;
}

/** The subscription state the entitlement engine reads (permission-matrix §3). */
export type SubscriptionState = "none" | "active" | "expired" | "cancelled" | "suspended" | "trial";

/** The statuses the hourly sweep closes at the term's end (subscription-expiry.service.ts). */
const RUNNING: readonly SubscriptionStatus[] = ["active", "expiring"];

const isRunning = (term: SubscriptionTerm, now: Date): boolean =>
  RUNNING.includes(term.status) && (term.endsAt === null || term.endsAt > now);

/**
 * Where a subscription stands at `now`. The sweep writes `expired` once an hour, so a term past its end
 * counts as expired from that moment, whatever its row still says (D-275).
 *
 * @example
 * statusAt({ status: "expiring", endsAt: yesterday }, now); // "expired"
 */
export function statusAt(term: SubscriptionTerm, now: Date): SubscriptionStatus {
  return RUNNING.includes(term.status) && !isRunning(term, now) ? "expired" : term.status;
}

/**
 * Reduce an account's subscriptions to the single state §3 scores. An active (or expiring, still within
 * term) subscription grants its modules; a lapsed one (expired/cancelled/suspended) keeps only the
 * read-only lapsed set; a `pending_payment` (unpaid) or no subscription grants nothing (AC-02.3). A
 * renewal is a new row, so the strongest state across the account's subscriptions wins (AC-02.11).
 *
 * @example
 * effectiveSubscription([{ status: "active", endsAt: nextYear }], now); // "active"
 */
export function effectiveSubscription(
  terms: readonly SubscriptionTerm[],
  now: Date,
): SubscriptionState {
  if (terms.some((term) => isRunning(term, now))) return "active";
  const statuses = terms.map((term) => statusAt(term, now));
  if (statuses.includes("trial")) return "trial";
  if (statuses.includes("suspended")) return "suspended";
  if (statuses.includes("cancelled")) return "cancelled";
  if (statuses.includes("expired")) return "expired";
  return "none";
}

/**
 * When the answer above can next change by itself: the soonest end still ahead of a running term. What
 * was worked out from these terms is not kept past it.
 *
 * @example
 * nextTermEnd([{ status: "active", endsAt: tonight }], now); // tonight
 */
export function nextTermEnd(terms: readonly SubscriptionTerm[], now: Date): Date | null {
  const ends = terms
    .filter((term) => isRunning(term, now))
    .flatMap((term) => (term.endsAt === null ? [] : [term.endsAt.getTime()]));
  return ends.length === 0 ? null : new Date(Math.min(...ends));
}
