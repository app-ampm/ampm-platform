import { z } from "zod";

import { paymentClientView } from "./payments.js";
import { subscriptionClientView } from "./subscriptions.js";

/**
 * The client's own plan (CP-01's plan card and CP-11, D-217), `GET /crm/portal/plan`.
 *
 * - `current`: the term that covers today (active, expiring or paused), else the last one that ended
 *   (expired or cancelled); null before the first payment. An unpaid order is never a term.
 * - `next`: a renewal paid while the current term still runs. It starts when that term ends (D-217), so
 *   no day is lost; null when none is waiting.
 * - `renewable`: whether to offer Renew: the current term is ending soon or has ended and no renewal is
 *   waiting. A paused or cancelled plan is AMPM's to lift, so it offers none.
 */
export const portalPlan = z
  .object({
    current: subscriptionClientView.nullable(),
    next: subscriptionClientView.nullable(),
    renewable: z.boolean(),
  })
  .strict();
export type PortalPlan = z.infer<typeof portalPlan>;

/**
 * The client's own payment history (CP-11, D-217), `GET /crm/portal/payments`: the receipts AMPM shows
 * them (inbound, client-visible, paid or refunded), newest first, at most the last 50. Never an order
 * that was not paid, and never a finance-internal field (`paymentClientView` is strict).
 */
export const portalPaymentList = z.object({ items: z.array(paymentClientView) }).strict();
export type PortalPaymentList = z.infer<typeof portalPaymentList>;
