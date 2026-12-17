import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/** Fixtures share this account-name prefix and contact-email prefix, so cleanup is self-contained. */
const TAG = "E2E-SubDetail";
const EMAIL_PREFIX = "e2e-sub-detail";
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * TW-14's API end to end (W3 slice 3c, D-216): the Super Admin extends a subscription by days with a
 * reason, and an expiring one carried past the notice period is active again; Sales and Finance are
 * refused; the history reads the subscription's moves with who made them and why; and the payment
 * ledger narrows to one subscription.
 */
describe("Subscription detail: extend, history and payments (e2e)", () => {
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
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(suffix: string): Promise<{ accountId: string; userId: string }> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect" },
      select: { id: true },
    });
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} ${suffix}`,
        email: `${EMAIL_PREFIX}-${suffix}@example.com`,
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
    return { accountId: account.id, userId: user.id };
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

  async function activeSubscription(suffix: string) {
    const client = await provision(suffix);
    const created = await http()
      .post("/crm/subscriptions")
      .set("authorization", await bearer("local:sm"))
      .send({ accountId: client.accountId, planId })
      .expect(201);
    const subscriptionId = created.body.data.subscriptionId as string;
    await http()
      .post(`/crm/subscriptions/${subscriptionId}/record-payment`)
      .set("authorization", await bearer("local:fa"))
      .send({ reference: "NEFT-TEST-0003", method: "bank_transfer" })
      .expect(200);
    return { ...client, subscriptionId };
  }

  const extend = async (subject: string, id: string, days: number, status: number) =>
    http()
      .post(`/crm/subscriptions/${id}/extend`)
      .set("authorization", await bearer(subject))
      .send({ days, reason: "Goodwill for the delay" })
      .expect(status);

  it("lets the Super Admin alone extend an active plan by days, with the client told", async () => {
    const { subscriptionId, userId } = await activeSubscription("active");
    const before = await prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    await extend("local:sm", subscriptionId, 30, 403);
    // Finance holds no update of subscriptions but the status: the guard answers as for a missing one.
    await extend("local:fa", subscriptionId, 30, 404);
    const res = await extend("local:admin", subscriptionId, 30, 200);
    expect(res.body.data.status).toBe("active");
    const end = before.endsAt?.getTime() ?? 0;
    expect(new Date(res.body.data.endsAt).getTime()).toBe(end + 30 * DAY_MS);
    const notice = await prisma.notification.findFirst({
      where: { recipientId: userId, templateKey: "subscription.extended" },
    });
    expect(notice).not.toBeNull();
  });

  it("returns an expiring plan to active past the notice period, and keeps it expiring within", async () => {
    const { subscriptionId } = await activeSubscription("expiring");
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: "expiring", endsAt: new Date(Date.now() + 3 * DAY_MS) },
    });
    const short = await extend("local:admin", subscriptionId, 1, 200);
    expect(short.body.data.status).toBe("expiring");
    const long = await extend("local:admin", subscriptionId, 30, 200);
    expect(long.body.data.status).toBe("active");
  });

  it("refuses to extend an unpaid order, and lists the history with who and why", async () => {
    const pending = await provision("pending");
    const created = await http()
      .post("/crm/subscriptions")
      .set("authorization", await bearer("local:sm"))
      .send({ accountId: pending.accountId, planId })
      .expect(201);
    await extend("local:admin", created.body.data.subscriptionId as string, 5, 409);

    const { subscriptionId } = await activeSubscription("history");
    await http()
      .post(`/crm/subscriptions/${subscriptionId}/suspend`)
      .set("authorization", await bearer("local:fa"))
      .send({ reason: "Cheque bounced" })
      .expect(200);
    await extend("local:admin", subscriptionId, 10, 200);
    const res = await http()
      .get(`/crm/subscriptions/${subscriptionId}/history`)
      .set("authorization", await bearer("local:sm"))
      .expect(200);
    const items = res.body.data.items as { kind: string; reason: string | null; by: string }[];
    expect(items[0]).toMatchObject({
      kind: "extended",
      reason: "Goodwill for the delay",
      by: "staff",
    });
    expect(items[1]).toMatchObject({
      kind: "status",
      fromStatus: "active",
      toStatus: "suspended",
      reason: "Cheque bounced",
    });
    expect(items.map((item) => item.kind)).toContain("created");

    const payments = await http()
      .get(`/crm/payments?subscriptionId=${subscriptionId}`)
      .set("authorization", await bearer("local:fa"))
      .expect(200);
    // The gateway order raised at purchase and Finance's manual payment, both this subscription's.
    const related = (payments.body.data.items as { relatedId: string }[]).map((p) => p.relatedId);
    expect(related.length).toBeGreaterThan(0);
    expect(new Set(related)).toEqual(new Set([subscriptionId]));
    const finance = await http()
      .get(`/crm/subscriptions/${subscriptionId}/history`)
      .set("authorization", await bearer("local:fa"))
      .expect(200);
    expect(finance.body.data.items.length).toBe(items.length);
  });
});
