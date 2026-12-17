import type { FieldGroup } from "./conditions";
import { can, type PolicyPrincipal } from "./engine";

/**
 * The decision behind recording a manual (off-gateway) payment for a subscription awaiting one.
 * Recording activates the subscription, so it changes the subscription's status and nothing else on
 * it: `crm.subscriptions.update` with the status as the only field (permission-matrix §5.2). Super
 * Admin and Sales hold that update outright; Finance holds it for the status alone ("RU status"),
 * which is all recording takes, so Finance may record too (decided with AMPM, D-125). The API's route
 * guard and the app's action both read this, so the two never disagree.
 *
 * @example
 * \@RequirePermission(RECORD_SUBSCRIPTION_PAYMENT.key, { fields: RECORD_SUBSCRIPTION_PAYMENT.fields })
 */
export const RECORD_SUBSCRIPTION_PAYMENT = {
  key: "crm.subscriptions.update",
  fields: ["status"],
} as const satisfies { readonly key: string; readonly fields: readonly FieldGroup[] };

/**
 * Whether the principal may record a manual payment for a subscription (RECORD_SUBSCRIPTION_PAYMENT).
 *
 * @example
 * const canRecord = canRecordSubscriptionPayment({ type: "staff", roles: me.roles });
 */
export function canRecordSubscriptionPayment(principal: PolicyPrincipal): boolean {
  const { key, fields } = RECORD_SUBSCRIPTION_PAYMENT;
  return can(principal, key, { fields });
}

/**
 * The route guard of every staff move of a subscription's status (W3 slice 3a, D-214): suspend,
 * resume and cancel change the status alone, so they need what recording a payment needs. The guard
 * lets SA, SM and FA through; §7 (`canTransition`) then decides each move: SA and FA suspend and
 * resume, SA and SM cancel.
 *
 * @example
 * \@RequirePermission(CHANGE_SUBSCRIPTION_STATUS.key, { fields: CHANGE_SUBSCRIPTION_STATUS.fields })
 */
export const CHANGE_SUBSCRIPTION_STATUS = RECORD_SUBSCRIPTION_PAYMENT;

/**
 * The route guard of the staff subscription reads (TW-14, D-216): the list, one subscription and its
 * history. Finance's grant is read and update of the status (permission-matrix §5.2 "RU status"), and
 * a subscription's status is read with the subscription, so the reads ask for the status field. The
 * guard lets SA, SM, HT and FA through; a field-blind reader of subscriptions passes as before.
 *
 * @example
 * \@RequirePermission(READ_SUBSCRIPTION_STATUS.key, { fields: READ_SUBSCRIPTION_STATUS.fields })
 */
export const READ_SUBSCRIPTION_STATUS = {
  key: "crm.subscriptions.read",
  fields: ["status"],
} as const satisfies { readonly key: string; readonly fields: readonly FieldGroup[] };
