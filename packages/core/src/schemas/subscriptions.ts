import { z } from "zod";

import { cursorQuery, isoDateTime, money, page, uuid } from "./common.js";

/*
 * Contracts for subscriptions (Module B CRM, feature 8.3, AC-02): an account buys a plan, pays through
 * the Razorpay sandbox (hosted checkout — card data never touches AMPM), and the signed webhook (or a
 * Finance manual bank transfer) activates it. Entitlement gating is NOT in these contracts: it is a
 * computed decision (@ampm/policy), never a permission key or a stored module list (brief §6).
 */

export const subscriptionStatus = z.enum([
  "trial",
  "pending_payment",
  "active",
  "expiring",
  "expired",
  "suspended",
  "cancelled",
]);
export type SubscriptionStatus = z.infer<typeof subscriptionStatus>;

export const activationSource = z.enum(["gateway_webhook", "manual"]);
export type ActivationSource = z.infer<typeof activationSource>;

/**
 * Start a purchase (the Sales team workspace; the client self-purchase screen CP-11 defers). Creates a
 * `pending_payment` subscription, an `initiated` payment and a gateway order for hosted checkout. The
 * optional basic wedding details (§0a) are written to the account (couple names, preferred locations);
 * the wedding workspace itself stays locked (Phase 2).
 */
export const subscriptionCreateRequest = z.object({
  accountId: uuid,
  planId: uuid,
  weddingDetails: z
    .object({
      coupleNames: z.string().trim().max(255).optional(),
      preferredLocations: z.string().trim().max(10_000).optional(),
    })
    .optional(),
});
export type SubscriptionCreateRequest = z.infer<typeof subscriptionCreateRequest>;

/** The gateway order the browser's hosted checkout needs; `keyId` is the gateway's PUBLIC key. */
export const subscriptionOrder = z.object({
  provider: z.string(),
  orderId: z.string(),
  amount: money,
  keyId: z.string(),
});
export type SubscriptionOrder = z.infer<typeof subscriptionOrder>;

export const subscriptionCreateResponse = z.object({
  subscriptionId: uuid,
  status: subscriptionStatus,
  order: subscriptionOrder,
});
export type SubscriptionCreateResponse = z.infer<typeof subscriptionCreateResponse>;

/** A subscription as staff see it (TW-14). CLIENT-class fields; no payment internals. */
export const subscriptionView = z.object({
  id: uuid,
  accountId: uuid,
  planId: uuid,
  status: subscriptionStatus,
  startsAt: isoDateTime.nullable(),
  endsAt: isoDateTime.nullable(),
  trialEndsAt: isoDateTime.nullable(),
  autoRenew: z.boolean(),
  activationSource: activationSource.nullable(),
  /** Why and when staff suspended it (D-214); cleared when it resumes. Staff only, never the client. */
  suspendedAt: isoDateTime.nullable(),
  suspendReason: z.string().nullable(),
  /** Why and when it was cancelled (D-214): by staff, or by the System for an unpaid order. */
  cancelledAt: isoDateTime.nullable(),
  cancelReason: z.string().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type SubscriptionView = z.infer<typeof subscriptionView>;

/**
 * Suspending or cancelling a subscription takes a reason (permission-matrix §7, D-214): Finance's for
 * a suspension (non-payment, a dispute), the Super Admin's or Sales' for a cancellation. Staff only.
 */
export const subscriptionReasonRequest = z.object({
  reason: z.string().trim().min(3).max(255),
});
export type SubscriptionReasonRequest = z.infer<typeof subscriptionReasonRequest>;

/**
 * A subscription as the account's own client sees it (CP-11 portal, when it lands). Strict and narrow;
 * no internal field. No route serialises this yet (the portal defers with the screen).
 */
export const subscriptionClientView = z
  .object({
    id: uuid,
    status: subscriptionStatus,
    startsAt: isoDateTime.nullable(),
    endsAt: isoDateTime.nullable(),
  })
  .strict();
export type SubscriptionClientView = z.infer<typeof subscriptionClientView>;

/** List/filter subscriptions (cursor-paginated by id); the cursor is a UUID, validated at the edge so a
 *  malformed cursor is a 400, not a Postgres uuid-cast 500. */
export const subscriptionListQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  accountId: uuid.optional(),
  status: subscriptionStatus.optional(),
});
export type SubscriptionListQuery = z.infer<typeof subscriptionListQuery>;

export const subscriptionPage = page(subscriptionView);
export type SubscriptionPage = z.infer<typeof subscriptionPage>;

/**
 * The client self-purchase (CP-11 portal): a signed-in client buys a plan for their own account. The
 * account is derived from the principal server-side (never the body), so the request carries only the
 * plan; the response is the same gateway order the staff purchase returns.
 */
export const portalSubscriptionCreateRequest = z.object({ planId: uuid }).strict();
export type PortalSubscriptionCreateRequest = z.infer<typeof portalSubscriptionCreateRequest>;

/**
 * Development-only: complete the stub gateway payment for a pending subscription, running the real
 * activation (no Razorpay UI). Refused unless PAYMENT_PROVIDER is the stub and NODE_ENV is not production.
 */
export const devCompletePaymentRequest = z.object({ subscriptionId: uuid }).strict();
export type DevCompletePaymentRequest = z.infer<typeof devCompletePaymentRequest>;

export const devCompletePaymentResponse = z.object({
  subscriptionId: uuid,
  status: subscriptionStatus,
});
export type DevCompletePaymentResponse = z.infer<typeof devCompletePaymentResponse>;

/**
 * The client's hosted-checkout result (CP-11 portal): after Razorpay Standard Checkout succeeds in the
 * browser, the client posts back the payment id, order id and checkout signature for the signed-in
 * caller's OWN pending subscription. The server re-derives HMAC-SHA256(`<orderId>|<paymentId>`) with the
 * gateway KEY SECRET (never sent to the browser) and, on a match, runs the same idempotent activation the
 * signed webhook runs — so a webhook that already activated this order makes the call a no-op. A mismatch
 * or a bad signature is a 400 that activates nothing. `POST /crm/portal/verify-payment`.
 */
export const portalVerifyPaymentRequest = z
  .object({
    subscriptionId: uuid,
    razorpayPaymentId: z.string().trim().min(1).max(255),
    razorpayOrderId: z.string().trim().min(1).max(255),
    razorpaySignature: z.string().trim().min(1).max(512),
  })
  .strict();
export type PortalVerifyPaymentRequest = z.infer<typeof portalVerifyPaymentRequest>;

export const portalVerifyPaymentResponse = z.object({
  subscriptionId: uuid,
  status: subscriptionStatus,
});
export type PortalVerifyPaymentResponse = z.infer<typeof portalVerifyPaymentResponse>;
