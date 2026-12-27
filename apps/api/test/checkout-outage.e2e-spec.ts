import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import {
  PAYMENT_ADAPTER,
  type PaymentAdapter,
} from "../src/modules/crm/subscriptions/payment.adapter.js";
import { makeClientLogin, removeClientLogin, type ClientLogin } from "./client-login.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Outage";

/**
 * AC-28.4 at the checkout: the payment gateway can't be reached while a client buys a plan. They are told it didn't
 * work, with nothing of the gateway's own words; no payment is written and nothing is opened to them. When it is back
 * the same purchase goes on, and there is still one of it.
 */
describe("Buying a plan while the payment gateway is down (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let client: ClientLogin;
  let bearer: string;

  beforeAll(async () => {
    const api = await startApi();
    app = api.app;
    prisma = app.get(PrismaService);
    await removeClientLogin(prisma, TAG);
    client = await makeClientLogin(prisma, TAG);
    bearer = `Bearer ${await api.mint(client.subject)}`;
  });

  afterAll(async () => {
    await removeClientLogin(prisma, TAG);
    await app.close();
  });

  it("AC-28.4: says so, writes no payment, and goes on with the same purchase afterwards", async () => {
    const { id: planId } = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const buy = () =>
      request(app.getHttpServer())
        .post("/crm/portal/subscriptions")
        .set("authorization", bearer)
        .send({ planId });
    const its = { accountId: client.accountId };

    const gateway = app.get<PaymentAdapter>(PAYMENT_ADAPTER);
    const down = vi
      .spyOn(gateway, "createOrder")
      .mockRejectedValue(new Error("connect ECONNREFUSED gateway.example"));
    const failed = await buy();
    down.mockRestore();
    expect(failed.status).toBeGreaterThanOrEqual(500);
    expect(failed.body.error).toMatchObject({
      code: expect.any(String),
      message: expect.stringMatching(/\w/),
    });
    expect(JSON.stringify(failed.body)).not.toMatch(/ECONNREFUSED|gateway\.example|stack/);
    expect(await prisma.payment.count({ where: its })).toBe(0);
    const left = await prisma.subscription.findMany({ where: its });
    expect(left.map(({ status }) => status)).toEqual(["pending_payment"]);

    const again = await buy();
    expect(again.status).toBe(201);
    expect(again.body.data.subscriptionId).toBe(left[0]?.id);
    expect(await prisma.subscription.count({ where: its })).toBe(1);
    expect(await prisma.payment.count({ where: its })).toBe(1);
  });
});
