import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { SubscriptionExpiryService } from "../src/modules/crm/subscriptions/subscription-expiry.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-PortalPlan";
const EMAIL_PREFIX = "e2e-portal-plan";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The client's own plan and receipts (CP-01, CP-11, D-217): what `GET /crm/portal/plan` and
 * `/payments` show through a purchase, the ending window and a renewal, which starts when the running
 * term ends, so the old term's expiry tells the client nothing.
 */
describe("Client plan and renewal (e2e)", () => {
  let app: NestExpressApplication;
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
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provisionClient(suffix: string): Promise<{ email: string; userId: string }> {
    const account = await prisma.clientAccount.create({
      // The wedding details are confirmed, so the portal may sell a plan (D-218).
      data: { name: `${TAG} ${suffix}`, status: "prospect", weddingDetailsAt: new Date() },
      select: { id: true },
    });
    const email = `${EMAIL_PREFIX}-${suffix}@example.com`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} ${suffix}`,
        email,
        status: "active",
        identitySubject: `local:${EMAIL_PREFIX}-${suffix}`,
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
    return { email, userId: user.id };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });

  async function devLogin(email: string): Promise<string> {
    const res = await http().post("/auth/dev-login").send({ email }).expect(200);
    return res.body.data.accessToken as string;
  }

  /** Buy the plan and complete the stub payment; the new subscription's id. */
  async function buy(token: string): Promise<string> {
    const purchase = await http()
      .post("/crm/portal/subscriptions")
      .set(auth(token))
      .send({ planId })
      .expect(201);
    const subscriptionId = purchase.body.data.subscriptionId as string;
    await http()
      .post("/crm/portal/complete-payment")
      .set(auth(token))
      .send({ subscriptionId })
      .expect(200);
    return subscriptionId;
  }

  const planOf = async (token: string) =>
    (await http().get("/crm/portal/plan").set(auth(token)).expect(200)).body.data;
  const receiptsOf = async (token: string) =>
    (await http().get("/crm/portal/payments").set(auth(token)).expect(200)).body.data.items;

  it("shows the plan and receipts, and starts a renewal where the running term ends", async () => {
    const client = await provisionClient("renewer");
    const token = await devLogin(client.email);
    expect(await planOf(token)).toEqual({ current: null, next: null, renewable: false });

    const first = await buy(token);
    const bought = await planOf(token);
    expect(bought).toMatchObject({ current: { id: first, status: "active" }, renewable: false });
    expect(bought.current.planName).toEqual(expect.any(String));
    const receipts = await receiptsOf(token);
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({ purpose: "subscription", status: "succeeded" });
    expect(receipts[0]).not.toHaveProperty("providerRef");

    // Into the notice window: Renew is offered.
    const endsAt = new Date(Date.now() + 5 * DAY_MS);
    await prisma.subscription.update({
      where: { id: first },
      data: { status: "expiring", endsAt },
    });
    expect((await planOf(token)).renewable).toBe(true);

    const renewal = await buy(token);
    const renewed = await prisma.subscription.findUniqueOrThrow({ where: { id: renewal } });
    expect(renewed.startsAt?.toISOString()).toBe(endsAt.toISOString());
    expect(await planOf(token)).toMatchObject({
      current: { id: first, status: "expiring" },
      next: { id: renewal, status: "active", startsAt: endsAt.toISOString() },
      renewable: false,
    });
    expect(await receiptsOf(token)).toHaveLength(2);

    // The old term ends: it expires, but the client has renewed, so nothing tells them it ended.
    await app.get(SubscriptionExpiryService).runSweep(new Date(endsAt.getTime() + DAY_MS));
    const old = await prisma.subscription.findUniqueOrThrow({ where: { id: first } });
    expect(old.status).toBe("expired");
    const told = await prisma.notification.count({
      where: { recipientId: client.userId, templateKey: "subscription.expired" },
    });
    expect(told).toBe(0);
  });

  it("closes the hotels the moment the plan ends, before the sweep has run (D-275)", async () => {
    const token = await devLogin((await provisionClient("ends-now")).email);
    const modulesOf = async (): Promise<string[]> =>
      (await http().get("/me").set(auth(token)).expect(200)).body.data.entitlements.modules;
    const id = await buy(token);
    const endsAt = new Date(Date.now() + 2_000);
    await prisma.subscription.update({ where: { id }, data: { endsAt } });
    expect(await modulesOf()).toContain("hotel_discovery");
    await new Promise((resolve) => setTimeout(resolve, 2_100));
    expect(await modulesOf()).not.toContain("hotel_discovery");
    expect(await planOf(token)).toMatchObject({
      current: { id, status: "expired" },
      renewable: true,
    });
    // Only the page and the access read it so: the row still waits for the sweep.
    const row = await prisma.subscription.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("active");
  });

  it("answers a staff member as if the plan did not exist", async () => {
    const staff = await devLogin("sales@example.com");
    await http().get("/crm/portal/plan").set(auth(staff)).expect(404);
    await http().get("/crm/portal/payments").set(auth(staff)).expect(404);
  });
});
