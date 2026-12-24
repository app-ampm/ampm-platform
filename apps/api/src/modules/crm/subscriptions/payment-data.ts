import type { ManualPaymentRequest } from "@ampm/core";

import type { PaymentWriteData } from "./payments.repository.js";
import type { PlanRow } from "./plans.repository.js";

/*
 * The payment rows a plan's purchase writes: inbound, for the plan's price, and visible to the client.
 */

/** Whose payment it is, for which plan, and who is writing it down. */
export interface PlanPayment {
  readonly accountId: string;
  readonly subscriptionId: string;
  readonly plan: PlanRow;
  readonly actorId: string;
}

type PaidHow = Pick<
  PaymentWriteData,
  "method" | "provider" | "providerRef" | "reference" | "status" | "paidAt" | "recordedBy"
>;

function planPayment(to: PlanPayment, how: PaidHow): PaymentWriteData {
  return {
    accountId: to.accountId,
    direction: "inbound",
    counterpartyType: "client",
    purpose: "subscription",
    relatedType: "subscription",
    relatedId: to.subscriptionId,
    amount: to.plan.priceAmount,
    currency: to.plan.currency,
    clientVisible: true,
    createdBy: to.actorId,
    ...how,
  };
}

/** The gateway payment a purchase records: initiated until the webhook lands. */
export function gatewayPaymentData(to: PlanPayment, orderId: string): PaymentWriteData {
  return planPayment(to, {
    method: "gateway",
    provider: "razorpay",
    providerRef: orderId,
    reference: null,
    status: "initiated",
    paidAt: null,
    recordedBy: null,
  });
}

/** The transfer a client says they will make: pending until Finance records what reached the bank. */
export function awaitedTransferData(to: PlanPayment): PaymentWriteData {
  return planPayment(to, {
    method: "bank_transfer",
    provider: null,
    providerRef: null,
    reference: null,
    status: "pending",
    paidAt: null,
    recordedBy: null,
  });
}

/** The payment Finance records by hand: already succeeded, outside the gateway. */
export function manualPaymentData(
  to: PlanPayment,
  providerRef: string,
  request: ManualPaymentRequest,
): PaymentWriteData {
  return planPayment(to, {
    method: request.method,
    provider: null,
    providerRef,
    reference: request.reference,
    status: "succeeded",
    paidAt: request.paidAt ? new Date(request.paidAt) : new Date(),
    recordedBy: to.actorId,
  });
}
