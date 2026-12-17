import { staffPolicyPrincipal, useMe } from "@ampm/api-client";
import type { SubscriptionStatus, SubscriptionView } from "@ampm/core";
import {
  canExtendSubscription,
  canRecordSubscriptionPayment,
  canTransition,
  type PolicyPrincipal,
} from "@ampm/policy";

/** The changes TW-14 offers the reader on one subscription; each false when they may not. */
export interface SubscriptionActions {
  readonly canRecordPayment: boolean;
  readonly canSuspend: boolean;
  readonly canResume: boolean;
  readonly canCancel: boolean;
  readonly canExtend: boolean;
}

const NONE: SubscriptionActions = {
  canRecordPayment: false,
  canSuspend: false,
  canResume: false,
  canCancel: false,
  canExtend: false,
};

/** A subscription with a running term, whose end date the Super Admin may move (D-216). */
const EXTENDABLE: readonly SubscriptionStatus[] = ["active", "expiring", "suspended"];

const moves = (principal: PolicyPrincipal, from: SubscriptionStatus, to: SubscriptionStatus) =>
  canTransition(principal, "subscription", from, to) !== null;

/**
 * What this principal may do to this subscription, decided as the server does: §7 for the status
 * moves (SA and FA suspend and resume, SA and SM cancel, D-214), the Super Admin alone for the
 * extension (D-216), and the manual payment rule for an unpaid order. The server stays the real gate.
 *
 * @example
 * subscriptionActions({ type: "staff", roles: ["FA"] }, subscription).canSuspend; // true when active
 */
export function subscriptionActions(
  principal: PolicyPrincipal | null,
  subscription: SubscriptionView,
): SubscriptionActions {
  if (!principal) return NONE;
  const { status } = subscription;
  return {
    canRecordPayment: status === "pending_payment" && canRecordSubscriptionPayment(principal),
    canSuspend: moves(principal, status, "suspended"),
    canResume: status === "suspended" && moves(principal, status, "active"),
    canCancel: moves(principal, status, "cancelled"),
    canExtend:
      EXTENDABLE.includes(status) &&
      subscription.endsAt !== null &&
      canExtendSubscription(principal),
  };
}

/** The signed-in staff member's actions on the subscription; none until `/me` answers. */
export function useSubscriptionActions(
  subscription: SubscriptionView | undefined,
): SubscriptionActions {
  const me = useMe();
  const principal = me.data ? staffPolicyPrincipal(me.data) : null;
  return subscription ? subscriptionActions(principal, subscription) : NONE;
}
