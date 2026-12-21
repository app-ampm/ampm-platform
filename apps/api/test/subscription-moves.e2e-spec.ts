import { createHmac } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { StubPaymentAdapter } from "../src/modules/crm/subscriptions/payment.adapter.js";
import { SubscriptionUnpaidService } from "../src/modules/crm/subscriptions/subscription-unpaid.service.js";
import { startApi } from "./start-api.js";

/** Fixtures share this account-name prefix and contact-email prefix, so cleanup is self-contained. */
const TAG = "E2E-Moves";
const EMAIL_PREFIX = "e2e-moves";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Staff moves of a subscription and the unpaid sweep end to end (W3 slice 3a, D-214): SA and FA suspend
 * and resume, SA and SM cancel, each with the reason recorded and the Flow 12 notices sent; a move the
 * status rules out is a 409 and one the role may not make a 403; the System cancels an order left
 * unpaid, and a capture landing on it afterwards tells Finance instead of starting the plan.
 */
describe("Subscription suspend, resume, cancel and the unpaid sweep (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let planId: string;

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.notification.deleteMany({
      where: { OR: [{ recipientId: { in: userIds } }, { entityId: { in: accountIds } }] },
    });
    await prisma.webhookEvent.deleteMany({ where: { eventId: { startsWith: EMAIL_PREFIX } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(
    suffix: string,
  ): Promise<{ accountId: string; subject: string; userId: string }> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect" },
      select: { id: true },
    });
    const subject = `local:${EMAIL_PREFIX}-${suffix}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} ${suffix}`,
        email: `${EMAIL_PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: subject,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: {
        accountId: account.id,
        name: `${TAG} ${suffix}`,
        relation: "primary",
        userId: user.id,
      },
    });
    return { accountId: account.id, subject, userId: user.id };
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const bearer = async (subject: string) => `Bearer ${await mint(subject)}`;

  async function purchase(accountId: string): Promise<{ subscriptionId: string; orderId: string }> {
    const res = await http()
      .post("/crm/subscriptions")
      .set("authorization", await bearer("local:sm"))
      .send({ accountId, planId })
      .expect(201);
    return { subscriptionId: res.body.data.subscriptionId, orderId: res.body.data.order.orderId };
  }

  async function activeSubscription(suffix: string) {
    const client = await provision(suffix);
    const { subscriptionId } = await purchase(client.accountId);
    await http()
      .post(`/crm/subscriptions/${subscriptionId}/record-payment`)
      .set("authorization", await bearer("local:fa"))
      .send({ reference: "NEFT-TEST-0002", method: "bank_transfer" })
      .expect(200);
    return { ...client, subscriptionId };
  }

  const act = async (subject: string, id: string, verb: string, status: number, reason?: string) =>
    http()
      .post(`/crm/subscriptions/${id}/${verb}`)
      .set("authorization", await bearer(subject))
      .send(reason === undefined ? {} : { reason })
      .expect(status);

  const modulesOf = async (subject: string): Promise<string[]> => {
    const res = await http()
      .get("/me")
      .set("authorization", await bearer(subject))
      .expect(200);
    return res.body.data.entitlements.modules as string[];
  };

  const noticesTo = async (userId: string) =>
    (
      await prisma.notification.findMany({
        where: { channel: "in_app", recipientId: userId },
        orderBy: { createdAt: "asc" },
      })
    ).map((row) => row.templateKey);

  it("lets Finance suspend with a reason and resume, closing and reopening discovery, with the notices", async () => {
    const { subscriptionId, subject, userId } = await activeSubscription("suspend");
    expect(await modulesOf(subject)).toContain("hotel_discovery");

    await act("local:sm", subscriptionId, "suspend", 403, "Not Sales' call");
    await act("local:fa", subscriptionId, "suspend", 400);
    const suspended = await act("local:fa", subscriptionId, "suspend", 200, "Cheque bounced");
    expect(suspended.body.data).toMatchObject({
      status: "suspended",
      suspendReason: "Cheque bounced",
    });
    expect(await modulesOf(subject)).not.toContain("hotel_discovery");
    await act("local:fa", subscriptionId, "suspend", 409, "Twice");

    await act("local:sm", subscriptionId, "resume", 403);
    const resumed = await act("local:fa", subscriptionId, "resume", 200);
    expect(resumed.body.data).toMatchObject({
      status: "active",
      suspendReason: null,
      suspendedAt: null,
    });
    expect(await modulesOf(subject)).toContain("hotel_discovery");
    await act("local:fa", subscriptionId, "resume", 409);

    expect(await noticesTo(userId)).toEqual([
      "subscription.activated",
      "subscription.suspended",
      "subscription.resumed",
    ]);
    const sales = await prisma.user.findFirstOrThrow({ where: { identitySubject: "local:sm" } });
    const salesKeys = await prisma.notification.findMany({
      where: {
        recipientId: sales.id,
        entityId: suspended.body.data.accountId,
        channel: "in_app",
      },
      select: { templateKey: true },
    });
    expect(salesKeys.map((row) => row.templateKey).sort()).toEqual([
      "subscription.activated.sales",
      "subscription.resumed.sales",
      "subscription.suspended.sales",
    ]);
    const audits = await prisma.auditEvent.findMany({
      where: { entityType: "subscription", entityId: subscriptionId },
      orderBy: { occurredAt: "asc" },
      select: { afterJson: true },
    });
    expect(audits.map((row) => row.afterJson)).toContainEqual({
      status: "suspended",
      reason: "Cheque bounced",
    });
  });

  it("lets Sales cancel with a reason, not Finance, and never resumes a cancellation", async () => {
    const { subscriptionId, subject, userId } = await activeSubscription("cancel");
    await act("local:fa", subscriptionId, "cancel", 403, "Client asked");
    const cancelled = await act("local:sm", subscriptionId, "cancel", 200, "Client asked");
    expect(cancelled.body.data).toMatchObject({
      status: "cancelled",
      cancelReason: "Client asked",
    });
    expect(cancelled.body.data.cancelledAt).not.toBeNull();
    expect(await modulesOf(subject)).not.toContain("hotel_discovery");
    await act("local:fa", subscriptionId, "resume", 409);
    await act("local:fa", subscriptionId, "suspend", 409, "Too late");
    expect(await noticesTo(userId)).toContain("subscription.cancelled");
  });

  it("cancels an order left unpaid past the window, and tells Finance of a capture that lands after", async () => {
    const stale = await provision("stale");
    const fresh = await provision("fresh");
    const old = await purchase(stale.accountId);
    const recent = await purchase(fresh.accountId);
    await prisma.subscription.update({
      where: { id: old.subscriptionId },
      data: { createdAt: new Date(Date.now() - 8 * DAY_MS) },
    });

    const result = await app.get(SubscriptionUnpaidService).runSweep();
    expect(result.cancelled).toBeGreaterThanOrEqual(1);
    const statusOf = async (id: string) =>
      (await prisma.subscription.findUniqueOrThrow({ where: { id } })).status;
    expect(await statusOf(old.subscriptionId)).toBe("cancelled");
    expect(await statusOf(recent.subscriptionId)).toBe("pending_payment");
    expect(await noticesTo(stale.userId)).toEqual([]);

    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: `pay_${EMAIL_PREFIX}`, order_id: old.orderId } } },
    });
    const signature = createHmac("sha256", StubPaymentAdapter.WEBHOOK_SECRET)
      .update(body)
      .digest("hex");
    await http()
      .post("/crm/webhooks/razorpay")
      .set("content-type", "application/json")
      .set("x-razorpay-signature", signature)
      .set("x-razorpay-event-id", `${EMAIL_PREFIX}-late`)
      .send(body)
      .expect(200);
    expect(await statusOf(old.subscriptionId)).toBe("cancelled");
    const finance = await prisma.user.findFirstOrThrow({ where: { identitySubject: "local:fa" } });
    const told = await prisma.notification.count({
      where: {
        recipientId: finance.id,
        templateKey: "subscription.paid_after_cancel.finance",
        entityId: stale.accountId,
        channel: "in_app",
      },
    });
    expect(told).toBe(1);
  });
});
