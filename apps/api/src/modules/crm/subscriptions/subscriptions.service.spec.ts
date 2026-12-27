import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { StubPaymentAdapter } from "./payment.adapter.js";
import type { PaymentAttemptsService } from "./payment-attempts.service.js";
import type { GatewayOrderRow, PaymentsRepository } from "./payments.repository.js";
import type { PlanRow, PlansRepository } from "./plans.repository.js";
import type { SubscriptionActivationService } from "./subscription-activation.service.js";
import type { SubscriptionsRepository } from "./subscriptions.repository.js";
import { SubscriptionsService } from "./subscriptions.service.js";

const MINUTE = 60_000;
const PLAN: PlanRow = {
  id: "plan-1",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  priceAmount: new Prisma.Decimal("4999.00"),
  currency: "INR",
  termDays: 365,
  trialDays: null,
  termsVersion: "2026-11",
  modules: [],
};
const REQUEST = { accountId: "account-1", planId: PLAN.id };

/** The subscription's newest gateway order, `ageMs` old, unpaid and for the plan's price unless told. */
function order(ageMs: number, overrides: Partial<GatewayOrderRow> = {}): GatewayOrderRow {
  return {
    orderId: "order_open",
    status: "initiated",
    amount: PLAN.priceAmount,
    currency: "INR",
    createdAt: new Date(Date.now() - ageMs),
    ...overrides,
  };
}

/** A pending subscription that already exists, whose newest gateway order is `latest`. */
function harness(latest: GatewayOrderRow | null, keysSince: Date | null = null) {
  const adapter = Object.assign(new StubPaymentAdapter(), { keysSince });
  const createOrder = vi.spyOn(adapter, "createOrder");
  const payments = {
    latestGatewayOrder: vi.fn(async () => latest),
  };
  const attempts = {
    record: vi.fn(async () => undefined),
    payOnline: vi.fn(async () => undefined),
    awaitTransfer: vi.fn(async () => undefined),
  };
  const service = new SubscriptionsService(
    {
      accountExists: vi.fn(async () => true),
      findPendingForAccountPlan: vi.fn(async () => "subscription-1"),
    } as unknown as SubscriptionsRepository,
    payments as unknown as PaymentsRepository,
    { findActiveById: vi.fn(async () => PLAN) } as unknown as PlansRepository,
    {} as SubscriptionActivationService,
    attempts as unknown as PaymentAttemptsService,
    {
      $transaction: vi.fn(async (fn: (tx: object) => Promise<unknown>) => fn({})),
    } as unknown as PrismaService,
    adapter,
  );
  return { service, createOrder, attempts };
}

describe("SubscriptionsService.create: one open order per pending subscription (D-149)", () => {
  it("mints a new one once other keys were pasted: the old order belongs to the old keys (D-436)", async () => {
    const pasted = new Date(Date.now() - 2 * MINUTE);
    const before = harness(order(5 * MINUTE), pasted);
    await before.service.create(REQUEST, "actor-1");
    expect(before.createOrder).toHaveBeenCalledOnce();
    const after = harness(order(MINUTE), pasted);
    await after.service.create(REQUEST, "actor-1");
    expect(after.createOrder).not.toHaveBeenCalled();
  });

  it("hands back the subscription's open order instead of minting another", async () => {
    const { service, createOrder, attempts } = harness(order(5 * MINUTE));
    const result = await service.create(REQUEST, "actor-1");
    expect(result).toMatchObject({
      subscriptionId: "subscription-1",
      status: "pending_payment",
      order: { provider: "stub", orderId: "order_open", keyId: StubPaymentAdapter.KEY_ID },
    });
    expect(createOrder).not.toHaveBeenCalled();
    expect(attempts.record).not.toHaveBeenCalled();
    expect(attempts.payOnline).toHaveBeenCalledWith("subscription-1", "order_open");
  });

  it("hands back an order whose payment attempt failed: the gateway still takes another", async () => {
    const { service, createOrder } = harness(order(MINUTE, { status: "failed" }));
    expect((await service.create(REQUEST, "actor-1")).order.orderId).toBe("order_open");
    expect(createOrder).not.toHaveBeenCalled();
  });

  it.each([
    ["there is no order yet", null],
    ["the open order is an hour old", order(60 * MINUTE + 1)],
    ["the plan's price changed since", order(MINUTE, { amount: new Prisma.Decimal("3999.00") })],
    ["the order was paid", order(MINUTE, { status: "succeeded" })],
    ["the client left the order for a transfer", order(MINUTE, { status: "cancelled" })],
  ])("mints a new order and records its payment when %s", async (_case, latest) => {
    const { service, createOrder, attempts } = harness(latest);
    const result = await service.create(REQUEST, "actor-1");
    expect(createOrder).toHaveBeenCalledOnce();
    expect(result.order.orderId).toMatch(/^order_stub_subscription-1_/);
    expect(result.order.keyId).toBe(StubPaymentAdapter.KEY_ID);
    expect(attempts.record).toHaveBeenCalledWith(
      expect.objectContaining({ providerRef: result.order.orderId, status: "initiated" }),
    );
  });
});

describe("SubscriptionsService.createByTransfer (D-305)", () => {
  it("waits for a transfer on the pending subscription, and makes no gateway order", async () => {
    const { service, createOrder, attempts } = harness(order(MINUTE));
    expect(await service.createByTransfer(REQUEST, "actor-1")).toEqual({
      subscriptionId: "subscription-1",
      status: "pending_payment",
    });
    expect(attempts.awaitTransfer).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: "account-1", subscriptionId: "subscription-1" }),
    );
    expect(createOrder).not.toHaveBeenCalled();
  });
});
