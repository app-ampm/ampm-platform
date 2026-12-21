import type { NestExpressApplication } from "@nestjs/platform-express";
import { indiaDay } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/** This suite's accounts share this name prefix, so its cleanup touches nothing else. */
const TAG = "E2E-PayRoles";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Who may record a manual (off-gateway) payment for a subscription awaiting one (D-125), and what the
 * recording keeps and refuses (D-262). Recording
 * activates the subscription, so it changes the status alone: Super Admin and Sales hold that update
 * outright, Finance for the status only ("RU status", permission-matrix §5.2). A reader of
 * subscriptions without it, the hotel team, is refused with 403 and nothing is written. Sales'
 * recording is covered by the purchase and activation suite.
 */
describe("Recording a manual subscription payment, by role (e2e)", () => {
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
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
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

  /** A prospect account with a subscription awaiting payment, bought by Sales. */
  async function pendingSubscription(suffix: string): Promise<string> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect" },
      select: { id: true },
    });
    const res = await http()
      .post("/crm/subscriptions")
      .set("authorization", await bearer("local:sm"))
      .send({ accountId: account.id, planId })
      .expect(201);
    return res.body.data.subscriptionId as string;
  }

  const record = async (
    subscriptionId: string,
    subject: string,
    reference: string,
    paidAt?: string,
  ) =>
    http()
      .post(`/crm/subscriptions/${subscriptionId}/record-payment`)
      .set("authorization", await bearer(subject))
      .send({ reference, method: "bank_transfer", paidAt });

  /** The day `offset` days from today in India, as the app sends a typed day: midnight UTC. */
  const indiaDayAsSent = (offset: number) =>
    `${indiaDay(new Date(Date.now() + offset * DAY_MS))}T00:00:00.000Z`;

  it("lets Finance record it: the status-only update is all recording takes", async () => {
    const subscriptionId = await pendingSubscription("finance");
    const res = await record(subscriptionId, "local:fa", "NEFT-ROLES-0001");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("active");
    expect(res.body.data.activationSource).toBe("manual");
  });

  it("keeps the bank's reference with the payment, for Finance's ledger and the audit trail", async () => {
    const subscriptionId = await pendingSubscription("reference");
    expect((await record(subscriptionId, "local:fa", "UTR 4021", indiaDayAsSent(0))).status).toBe(
      200,
    );
    const ledger = await http()
      .get("/crm/payments")
      .query({ subscriptionId })
      .set("authorization", await bearer("local:fa"))
      .expect(200);
    const transfer = ledger.body.data.items.find(
      (item: { method: string }) => item.method === "bank_transfer",
    );
    expect(transfer).toMatchObject({ reference: "UTR 4021", paidAt: indiaDayAsSent(0) });
    const event = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "payment", entityId: transfer.id, action: "create" },
    });
    expect(event.afterJson).toMatchObject({ reference: "UTR 4021", paidAt: indiaDayAsSent(0) });
  });

  it("refuses a payment dated in the future, writing nothing and leaving it awaiting payment", async () => {
    const subscriptionId = await pendingSubscription("future");
    const res = await record(subscriptionId, "local:fa", "UTR 4022", indiaDayAsSent(1));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_failed");
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    expect(sub.status).toBe("pending_payment");
    expect(
      await prisma.payment.count({ where: { relatedId: subscriptionId, method: "bank_transfer" } }),
    ).toBe(0);
  });

  it("refuses the hotel team, who read subscriptions but may not change one, writing nothing", async () => {
    const subscriptionId = await pendingSubscription("hotel-team");
    const res = await record(subscriptionId, "local:ht", "NEFT-ROLES-0002");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("forbidden");
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    expect(sub.status).toBe("pending_payment");
    expect(
      await prisma.payment.count({ where: { relatedId: subscriptionId, method: "bank_transfer" } }),
    ).toBe(0);
  });
});
