import { randomUUID } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  type DevCompletePaymentResponse,
  type PortalBankTransferResponse,
  type PortalVerifyPaymentRequest,
  type PortalVerifyPaymentResponse,
  type SubscriptionCreateResponse,
} from "@ampm/core";

import { requestContext, type RequestContext } from "../../../common/request-context.js";
import { findAccountIdForUser, weddingDetailsConfirmed } from "../../../db/account-lookup.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { AuditService } from "../../../policy/audit.service.js";
import { PAYMENT_ADAPTER, type PaymentAdapter } from "./payment.adapter.js";
import { PaymentsRepository } from "./payments.repository.js";
import { SubscriptionActivationService } from "./subscription-activation.service.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";
import { SubscriptionsService } from "./subscriptions.service.js";

/**
 * The client portal (feature CP-11). `subscribe` lets a signed-in client start a purchase for their OWN
 * account — the account is derived from the principal, never the request body (security.md) — and audits
 * the subscription create as the client (the staff route's interceptor audit does not fire for a client
 * principal). `completePayment` is a development-only convenience that finishes a stub gateway payment for
 * the caller's own pending subscription by running the real activation step as the system principal. It is
 * refused unless the stub gateway is active and NODE_ENV is not production (fail-closed, like dev-login).
 */
@Injectable()
export class PortalService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(PAYMENT_ADAPTER) private readonly adapter: PaymentAdapter,
    private readonly prisma: PrismaService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly subscriptions: SubscriptionsRepository,
    private readonly activation: SubscriptionActivationService,
    private readonly payments: PaymentsRepository,
    private readonly audit: AuditService,
  ) {}

  async subscribe(userId: string, planId: string): Promise<SubscriptionCreateResponse> {
    const accountId = await this.buyingAccount(userId);
    const result = await this.subscriptionsService.create({ accountId, planId }, userId);
    await this.auditStarted(result);
    return result;
  }

  /** The same purchase, to be paid by bank transfer: no gateway order, and Finance sees it waits (D-305). */
  async payByTransfer(userId: string, planId: string): Promise<PortalBankTransferResponse> {
    const accountId = await this.buyingAccount(userId);
    const result = await this.subscriptionsService.createByTransfer({ accountId, planId }, userId);
    await this.auditStarted(result);
    return result;
  }

  async completePayment(
    userId: string,
    subscriptionId: string,
  ): Promise<DevCompletePaymentResponse> {
    // Fail-closed, like dev-login: without the stub gateway, or in production, this endpoint does not exist.
    if (this.env.PAYMENT_PROVIDER !== "stub" || this.env.NODE_ENV === "production") {
      throw errors.notFound();
    }
    // Scope to the caller's OWN subscription — never complete an arbitrary account's payment.
    const accountId = await this.accountIdForUser(userId);
    const sub = await this.subscriptions.findById(subscriptionId);
    if (!sub || sub.accountId !== accountId) throw errors.notFound();
    const providerRef = await this.payments.gatewayRefForSubscription(subscriptionId);
    if (!providerRef) throw errors.notFound("No pending gateway payment for this subscription");
    // Run as the system principal, exactly as the webhook job does, so the activation audit attributes to SYS.
    await requestContext.run(this.systemContext("dev-payment"), () =>
      this.activation.activateByProviderRef({
        providerRef,
        source: "gateway_webhook",
        actorId: null,
      }),
    );
    return { subscriptionId, status: "active" };
  }

  /**
   * Confirm a Razorpay hosted-checkout payment for the caller's OWN pending subscription (CP-11): verify
   * the checkout signature, then, once the money was taken, run the same activation the webhook runs. While a bank
   * still holds it the plan stays waiting, and the webhook opens it. Idempotent — a webhook that
   * already activated this order makes the activation a no-op — and scoped to the caller's own account.
   */
  async verifyPayment(
    userId: string,
    request: PortalVerifyPaymentRequest,
  ): Promise<PortalVerifyPaymentResponse> {
    const accountId = await this.accountIdForUser(userId);
    const sub = await this.subscriptions.findById(request.subscriptionId);
    if (!sub || sub.accountId !== accountId) throw errors.notFound(); // denial equals absence
    const providerRef = await this.verifiedOrderRef(request);
    if (await this.adapter.isCaptured(providerRef, request.razorpayPaymentId)) {
      await this.activate(providerRef);
    }
    const updated = await this.subscriptions.findById(request.subscriptionId);
    return { subscriptionId: request.subscriptionId, status: updated?.status ?? sub.status };
  }

  private async activate(providerRef: string): Promise<void> {
    await requestContext.run(this.systemContext("portal-payment"), () =>
      this.activation.activateByProviderRef({
        providerRef,
        source: "gateway_webhook",
        actorId: null,
      }),
    );
  }

  /**
   * The verified gateway order reference for a verify request: the order recorded for this subscription,
   * whose id the caller echoed back and whose checkout signature is genuine. A mismatched order id or a
   * bad signature is a 400 that activates nothing (do NOT mark as paid) — fail-closed, like the webhook.
   */
  private async verifiedOrderRef(request: PortalVerifyPaymentRequest): Promise<string> {
    const providerRef = await this.payments.gatewayRefForSubscription(request.subscriptionId);
    if (!providerRef || providerRef !== request.razorpayOrderId) {
      throw errors.validation(
        [{ path: "razorpayOrderId", message: "Does not match this subscription's order" }],
        "Invalid payment",
      );
    }
    if (
      !this.adapter.verifyCheckoutSignature(
        request.razorpayOrderId,
        request.razorpayPaymentId,
        request.razorpaySignature,
      )
    ) {
      throw errors.validation(
        [{ path: "razorpaySignature", message: "Signature verification failed" }],
        "Invalid payment signature",
      );
    }
    return providerRef;
  }

  /** A system-principal request context (a fresh request id), so an activation audits as SYS (AC-21). */
  private systemContext(name: string): RequestContext {
    return { requestId: randomUUID(), ip: null, principal: { type: "system", name }, access: null };
  }

  /** The caller's account, once it may buy: Q2, the wedding comes first ("Your wedding", D-218). */
  private async buyingAccount(userId: string): Promise<string> {
    const accountId = await this.accountIdForUser(userId);
    if (!(await weddingDetailsConfirmed(this.prisma, accountId))) {
      throw errors.conflict("Tell us about your wedding before choosing a plan");
    }
    return accountId;
  }

  /**
   * The staff purchase audits the subscription create via the interceptor, which does not fire for a
   * client principal, so the client self-purchase audits its own subscription create here (§9).
   */
  private async auditStarted(started: PortalBankTransferResponse): Promise<void> {
    await this.audit.record({
      action: "create",
      entityType: "subscription",
      entityId: started.subscriptionId,
      after: { status: started.status },
    });
  }

  /** The client's own account, derived from their contact row — never trusted from the request. */
  private async accountIdForUser(userId: string): Promise<string> {
    const accountId = await findAccountIdForUser(this.prisma, userId);
    if (accountId === null) throw errors.notFound(); // no account for this client → denial equals absence
    return accountId;
  }
}
