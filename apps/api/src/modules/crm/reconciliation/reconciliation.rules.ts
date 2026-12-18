import type { ReconciliationItemKind } from "@ampm/core";

import type { GatewaySettlementRow } from "../subscriptions/settlement-report.js";
import type { ComparablePayment } from "./reconciliation.repository.js";

/*
 * How one settlement line is judged against AMPM's payments (TW-80, D-239). Pure, so the rules are
 * tested without a database.
 */

/** A line agrees with its payment, or it is a finding of this kind. */
export type LineVerdict = "matched" | Exclude<ReconciliationItemKind, "not_settled">;

/** A payment's amount in paise, from its two-decimal value. */
export function paymentMinor(payment: Pick<ComparablePayment, "amount">): number {
  return Math.round(payment.amount.toNumber() * 100);
}

/**
 * A captured-payment line matches when AMPM holds a gateway payment for its order with the same amount
 * and currency, recorded as succeeded. Anything else the gateway moved (a refund, a transfer, an
 * adjustment, or a payment AMPM never recorded) is not in AMPM; a matched order that disagrees differs.
 *
 * @example judgeLine({ lineType: "refund", … }, undefined); // "not_in_ampm"
 */
export function judgeLine(
  row: Pick<GatewaySettlementRow, "lineType" | "amountMinor" | "currency">,
  payment: ComparablePayment | undefined,
): LineVerdict {
  if (row.lineType !== "payment" || payment === undefined) return "not_in_ampm";
  const agrees =
    payment.currency === row.currency &&
    paymentMinor(payment) === row.amountMinor &&
    payment.status === "succeeded";
  return agrees ? "matched" : "differs";
}
