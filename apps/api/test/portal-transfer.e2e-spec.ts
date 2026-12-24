import { createHmac } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { StubPaymentAdapter } from "../src/modules/crm/subscriptions/payment.adapter.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-PortalTransfer";
const EMAIL_PREFIX = "e2e-portaltransfer";

interface PaymentLine {
  readonly method: string;
  readonly status: string;
  readonly reference: string | null;
}

/**
 * Paying for a plan by bank transfer from the client portal (CP-11, `POST /crm/portal/bank-transfer`), as
 * Finance sees it: the plan waits for a transfer and not for an online payment, one attempt at a time is
 * open, and nothing unfinished is left in the ledger once the plan has opened.
 */
describe("Paying for a plan by bank transfer (e2e)", () => {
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
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  /** A client with an account of their own, whose wedding details are given unless told. */
  async function client(suffix: string, hasWedding = true): Promise<Client> {
    const name = `${TAG} ${suffix}`;
    const account = await prisma.clientAccount.create({
      data: { name, status: "prospect", weddingDetailsAt: hasWedding ? new Date() : null },
      select: { id: true },
    });
    const subject = `local:${EMAIL_PREFIX}-${suffix}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name,
        email: `${EMAIL_PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: subject,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name, relation: "primary", userId: user.id },
    });
    return { accountId: account.id, subject };
  }

  interface Client {
    readonly accountId: string;
    readonly subject: string;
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

  async function send(subject: string, path: string, body: object) {
    return http()
      .post(path)
      .set("authorization", `Bearer ${await mint(subject)}`)
      .send(body);
  }

  async function byTransfer(subject: string): Promise<string> {
    const res = await send(subject, "/crm/portal/bank-transfer", { planId });
    expect(res.status).toBe(201);
    return res.body.data.subscriptionId as string;
  }

  async function online(subject: string): Promise<{ subscriptionId: string; orderId: string }> {
    const res = await send(subject, "/crm/portal/subscriptions", { planId });
    expect(res.status).toBe(201);
    return { subscriptionId: res.body.data.subscriptionId, orderId: res.body.data.order.orderId };
  }

  async function finance(path: string) {
    const res = await http()
      .get(path)
      .set("authorization", `Bearer ${await mint("local:fa")}`)
      .expect(200);
    return res.body.data.items;
  }

  /** The account's lines in Finance's ledger, newest first. */
  async function ledger(accountId: string): Promise<PaymentLine[]> {
    const items: PaymentLine[] = await finance(`/crm/payments?accountId=${accountId}`);
    return items.map(({ method, status, reference }) => ({ method, status, reference }));
  }

  /** "Last try" on the plan's row in Finance's report. */
  async function lastTry(subscriptionId: string): Promise<{ method: string; status: string }> {
    const items = await finance("/crm/reports/subscriptions?limit=100");
    const row = items.find(
      (item: { subscriptionId: string }) => item.subscriptionId === subscriptionId,
    );
    return { method: row.lastPayment.method, status: row.lastPayment.status };
  }

  const WAITING = { method: "bank_transfer", status: "pending", reference: null };

  it("shows Finance a plan that waits for a transfer, once however often the client asks", async () => {
    const buyer = await client("straight");
    const subscriptionId = await byTransfer(buyer.subject);
    expect(await byTransfer(buyer.subject)).toBe(subscriptionId);
    expect(await ledger(buyer.accountId)).toEqual([WAITING]);
    expect(await lastTry(subscriptionId)).toEqual({ method: "bank_transfer", status: "pending" });
  });

  it("closes the online try when the client turns to a transfer, and leaves one line once it is paid", async () => {
    const buyer = await client("online-first");
    const { subscriptionId, orderId } = await online(buyer.subject);
    expect(await byTransfer(buyer.subject)).toBe(subscriptionId);
    expect(await ledger(buyer.accountId)).toEqual([WAITING]);
    const closed = await prisma.payment.findUniqueOrThrow({ where: { providerRef: orderId } });
    expect(closed.status).toBe("cancelled");
    const audits = await prisma.auditEvent.findMany({ where: { entityId: closed.id } });
    expect(audits.map((audit) => audit.afterJson)).toContainEqual({ status: "cancelled" });

    const recorded = await send("local:fa", `/crm/subscriptions/${subscriptionId}/record-payment`, {
      reference: "UTR-TRANSFER-1",
      method: "bank_transfer",
    });
    expect(recorded.body.data.status).toBe("active");
    expect(await ledger(buyer.accountId)).toEqual([
      { method: "bank_transfer", status: "succeeded", reference: "UTR-TRANSFER-1" },
    ]);
    expect(await lastTry(subscriptionId)).toEqual({ method: "bank_transfer", status: "succeeded" });
  });

  it("goes back to an online payment when the client does", async () => {
    const buyer = await client("transfer-first");
    const subscriptionId = await byTransfer(buyer.subject);
    expect((await online(buyer.subject)).subscriptionId).toBe(subscriptionId);
    expect(await lastTry(subscriptionId)).toEqual({ method: "gateway", status: "initiated" });
    const done = await send(buyer.subject, "/crm/portal/complete-payment", { subscriptionId });
    expect(done.body.data.status).toBe("active");
    expect(await ledger(buyer.accountId)).toEqual([
      { method: "gateway", status: "succeeded", reference: null },
    ]);
  });

  it("still opens the plan when the online payment lands after the client asked for a transfer", async () => {
    const buyer = await client("late");
    const { subscriptionId, orderId } = await online(buyer.subject);
    await byTransfer(buyer.subject);
    const signature = createHmac("sha256", StubPaymentAdapter.KEY_SECRET)
      .update(`${orderId}|pay_late`)
      .digest("hex");
    const verified = await send(buyer.subject, "/crm/portal/verify-payment", {
      subscriptionId,
      razorpayOrderId: orderId,
      razorpayPaymentId: "pay_late",
      razorpaySignature: signature,
    });
    expect(verified.body.data.status).toBe("active");
    expect(await ledger(buyer.accountId)).toEqual([
      { method: "gateway", status: "succeeded", reference: null },
    ]);
  });

  it("closes what was left open when AMPM cancels the plan", async () => {
    const buyer = await client("cancelled");
    const subscriptionId = await byTransfer(buyer.subject);
    const res = await send("local:sm", `/crm/subscriptions/${subscriptionId}/cancel`, {
      reason: "The client changed their mind",
    });
    expect(res.body.data.status).toBe("cancelled");
    expect(await ledger(buyer.accountId)).toEqual([]);
  });

  it("is the client's own route, and asks about the wedding first", async () => {
    const staff = await send("local:sm", "/crm/portal/bank-transfer", { planId });
    expect(staff.status).toBe(404); // denial equals absence
    const early = await client("no-wedding", false);
    const refused = await send(early.subject, "/crm/portal/bank-transfer", { planId });
    expect(refused.status).toBe(409);
  });
});
