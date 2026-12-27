import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  type ManualPaymentRequest,
  type PortalBankTransferResponse,
  type SubscriptionCreateRequest,
  type SubscriptionCreateResponse,
  type SubscriptionListQuery,
  type SubscriptionPage,
  type SubscriptionView,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma, type PaymentStatus } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { toClientMoney } from "../../../common/money.js";
import { PAYMENT_ADAPTER, type PaymentAdapter } from "./payment.adapter.js";
import { PaymentAttemptsService } from "./payment-attempts.service.js";
import { gatewayPaymentData, manualPaymentData, type PlanPayment } from "./payment-data.js";
import { PaymentsRepository } from "./payments.repository.js";
import { PlansRepository, type PlanRow } from "./plans.repository.js";
import { SubscriptionActivationService } from "./subscription-activation.service.js";
import { assertSubscriptionMove } from "./subscription-moves.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";
import { toSubscriptionView } from "./subscriptions.view.js";

/**
 * How long a purchase hands back its subscription's open gateway order rather than minting another
 * (D-149): long enough for a checkout and its retries, short enough that an order made before a gateway
 * change (new keys, say) is replaced within the hour.
 */
const ORDER_REUSE_MS = 60 * 60 * 1000;
/** An order whose payment is still initiated, or whose attempt failed, can still be paid at the gateway. */
const PAYABLE: ReadonlySet<PaymentStatus> = new Set(["initiated", "failed"]);

/**
 * Subscriptions (Module B CRM, feature 8.3). A purchase creates a `pending_payment` subscription, an
 * `initiated` payment and a gateway order for hosted checkout; the signed webhook (or a Finance manual
 * bank transfer, TW-14) then activates it through the shared activation step. The client self-purchase
 * screen (CP-11) defers, so the purchase route is staff-initiated (`crm.subscriptions.create`). A
 * purchase repeated while its order is still open hands that order back, so repeating it (a double
 * click, a retry, the client portal's subscribe route called again) mints no second gateway order.
 */
@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly payments: PaymentsRepository,
    private readonly plans: PlansRepository,
    private readonly activation: SubscriptionActivationService,
    private readonly attempts: PaymentAttemptsService,
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_ADAPTER) private readonly adapter: PaymentAdapter,
  ) {}

  async create(
    request: SubscriptionCreateRequest,
    actorId: string,
  ): Promise<SubscriptionCreateResponse> {
    const started = await this.startPlan(request, actorId);
    // The subscription's still-open order, so a repeated purchase mints no second one (D-149).
    const orderId = (await this.openOrderFor(started)) ?? (await this.createOrder(started));
    await this.attempts.payOnline(started.subscriptionId, orderId);
    return {
      subscriptionId: started.subscriptionId,
      status: "pending_payment",
      order: {
        provider: this.adapter.provider,
        orderId,
        amount: toClientMoney(started.plan.priceAmount),
        keyId: this.adapter.keyId,
      },
    };
  }

  /**
   * Start a purchase to be paid by bank transfer (D-305): the pending subscription, and a payment that
   * waits for the money instead of a gateway order. Finance records the transfer when it arrives, which
   * activates the plan as ever (`recordManualPayment`).
   */
  async createByTransfer(
    request: SubscriptionCreateRequest,
    actorId: string,
  ): Promise<PortalBankTransferResponse> {
    const started = await this.startPlan(request, actorId);
    await this.attempts.awaitTransfer(started);
    return { subscriptionId: started.subscriptionId, status: "pending_payment" };
  }

  /**
   * The account's pending subscription to the plan, a new one unless one already waits: a retried purchase
   * (e.g. after an earlier order call failed) picks it back up rather than orphaning or duplicating it.
   */
  private async startPlan(
    request: SubscriptionCreateRequest,
    actorId: string,
  ): Promise<PlanPayment> {
    const { accountId } = request;
    const plan = await this.plans.findActiveById(request.planId);
    if (!plan) throw errors.notFound("No such plan");
    if (!(await this.subscriptions.accountExists(accountId))) {
      throw errors.notFound("No such account");
    }
    const subscriptionId =
      (await this.subscriptions.findPendingForAccountPlan(accountId, plan.id)) ??
      (await this.createPendingSubscription(request, plan, actorId));
    return { accountId, subscriptionId, plan, actorId };
  }

  /**
   * The order a pending subscription can still be paid through (D-149): its newest gateway order while
   * that is payable, made for the plan's current price with the keys that hold now, and less than
   * ORDER_REUSE_MS old. Null means a new order: the price or the keys changed, the order was paid, or it
   * is too old to hand out again.
   */
  private async openOrderFor({ subscriptionId, plan }: PlanPayment): Promise<string | null> {
    const latest = await this.payments.latestGatewayOrder(subscriptionId);
    if (!latest || !PAYABLE.has(latest.status)) return null;
    const recent = Date.now() - latest.createdAt.getTime() < ORDER_REUSE_MS;
    const samePrice = latest.amount.equals(plan.priceAmount) && latest.currency === plan.currency;
    const { keysSince } = this.adapter;
    const sameKeys = keysSince === null || latest.createdAt >= keysSince;
    return recent && samePrice && sameKeys ? latest.orderId : null;
  }

  /** Mints a gateway order for the subscription and records its initiated payment; the order id. */
  private async createOrder(started: PlanPayment): Promise<string> {
    const { plan, subscriptionId } = started;
    // The gateway order is a network call, kept outside the transaction; card data never touches AMPM.
    const order = await this.adapter.createOrder({
      amountMinor: toClientMoney(plan.priceAmount).minor,
      currency: plan.currency,
      receipt: subscriptionId,
    });
    await this.attempts.record(gatewayPaymentData(started, order.orderId));
    return order.orderId;
  }

  /** Create the pending subscription and record any basic wedding details (§0a) in one transaction. */
  private async createPendingSubscription(
    request: SubscriptionCreateRequest,
    plan: PlanRow,
    actorId: string,
  ): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const id = await this.subscriptions.create(
        {
          accountId: request.accountId,
          planId: plan.id,
          status: "pending_payment",
          createdBy: actorId,
        },
        tx,
      );
      if (request.weddingDetails) {
        await this.subscriptions.applyWeddingDetails(request.accountId, request.weddingDetails, tx);
      }
      return id;
    });
  }

  /**
   * Record a manual bank transfer against a pending subscription (TW-14, Finance), then run the same
   * activation step as the webhook (AC-02.4). The amount comes from the plan, not the request; the bank's
   * reference is kept with the payment, and a day still to come is refused (D-262). Runs in the recorder's
   * request, so the activation audit attributes to them; FA, SM or SA may (§7, D-125).
   */
  async recordManualPayment(
    subscriptionId: string,
    request: ManualPaymentRequest,
    principal: Principal,
  ): Promise<SubscriptionView> {
    const sub = await this.subscriptions.findById(subscriptionId);
    if (!sub) throw errors.notFound("No such subscription");
    if (sub.status !== "pending_payment") {
      throw errors.conflict("This subscription is not awaiting payment");
    }
    // §7 before anything is written: a recorder the matrix does not name records nothing (D-202).
    assertSubscriptionMove(principal, sub.status, "active");
    assertReceived(request.paidAt);
    const actorId = staffId(principal);
    const plan = await this.plans.findActiveById(sub.planId);
    if (!plan) throw errors.conflict("The subscription's plan is no longer available");
    const providerRef = `manual_${subscriptionId}`;
    try {
      const payment = { accountId: sub.accountId, subscriptionId, plan, actorId };
      await this.attempts.record(manualPaymentData(payment, providerRef, request));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("A manual payment is already recorded for this subscription");
      }
      throw error;
    }
    await this.activation.activateByProviderRef({ providerRef, source: "manual", actorId });
    const updated = await this.subscriptions.findById(subscriptionId);
    if (!updated) throw errors.notFound("No such subscription");
    return toSubscriptionView(updated);
  }

  async list(query: SubscriptionListQuery): Promise<SubscriptionPage> {
    const { rows, nextCursor } = await this.subscriptions.list(
      { accountId: query.accountId, status: query.status },
      query.limit,
      query.cursor,
    );
    return { items: rows.map(toSubscriptionView), nextCursor };
  }

  async get(subscriptionId: string): Promise<SubscriptionView> {
    const row = await this.subscriptions.findById(subscriptionId);
    if (!row) throw errors.notFound("No such subscription");
    return toSubscriptionView(row);
  }
}

/** Money received has a day that has come: a date after today in India is a slip of the keyboard (D-262). */
function assertReceived(paidAt: string | undefined): void {
  if (paidAt === undefined || indiaDay(new Date(paidAt)) <= indiaDay(new Date())) return;
  throw errors.validation([
    { path: "paidAt", message: "The day the payment was received can't be in the future" },
  ]);
}
