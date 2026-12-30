import { randomUUID } from "node:crypto";

import { errors } from "@ampm/core";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { AppModule } from "./app.module.js";
import { requestContext } from "./common/request-context.js";
import { PrismaService } from "./db/prisma.service.js";
import { ConfigService } from "./modules/admin/config/config.service.js";
import { SubscriptionActivationService } from "./modules/crm/subscriptions/subscription-activation.service.js";
import { SubscriptionsService } from "./modules/crm/subscriptions/subscriptions.service.js";
import { PrincipalService } from "./policy/principal.service.js";

const REDIS_URL = process.env["REDIS_URL"];
const DATABASE_URL = process.env["DATABASE_URL"];
/** A numbered database of its own, so that this worker takes no job of another test, and its lines can be told apart. */
const REDIS_DB = 5;
/** Long before the five minutes that a value is kept, and long enough for a busy machine. */
const SOON = { timeout: 3_000, interval: 20 };

/**
 * What one process changes, the other knows at once (D-457): the API and the worker beside each other, as they run in
 * production, against Redis and PostgreSQL. Both are configured in CI's Redis step; the unit run skips this.
 */
describe.skipIf(!REDIS_URL || !DATABASE_URL)("Two processes", { timeout: 30_000 }, () => {
  const saved = {
    ...{ JOB_WORKER: process.env["JOB_WORKER"], LOG_LEVEL: process.env["LOG_LEVEL"], REDIS_URL },
  };
  const tag = `two-processes-${randomUUID().slice(0, 8)}`;
  let api: INestApplicationContext;
  let worker: INestApplicationContext;
  let prisma: PrismaService;
  let accountId: string;
  let userId: string;

  beforeAll(async () => {
    process.env["LOG_LEVEL"] = "error";
    process.env["REDIS_URL"] = new URL(`/${REDIS_DB}`, REDIS_URL).href;
    delete process.env["JOB_WORKER"];
    api = await NestFactory.createApplicationContext(AppModule, { logger: false });
    process.env["JOB_WORKER"] = "true"; // as worker.ts sets it
    worker = await NestFactory.createApplicationContext(AppModule, { logger: false });
    prisma = api.get(PrismaService);
    const status = "active";
    const user = { userType: "client", name: tag, email: `${tag}@example.com`, status } as const;
    ({ id: userId } = await prisma.user.create({ data: { ...user, identitySubject: tag } }));
    ({ id: accountId } = await prisma.clientAccount.create({
      data: {
        ...{ name: tag, status: "prospect" },
        contacts: { create: { name: tag, relation: "primary", userId } },
      },
    }));
  });

  afterAll(async () => {
    await prisma.notification.deleteMany({ where: { recipientId: userId } });
    await prisma.payment.deleteMany({ where: { accountId } });
    await prisma.subscription.deleteMany({ where: { accountId } });
    await prisma.accountContact.deleteMany({ where: { accountId } });
    await prisma.clientAccount.delete({ where: { id: accountId } });
    await prisma.user.delete({ where: { id: userId } });
    await worker.close();
    await api.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  /** Cuts both processes' lines to the news, as a restart of Redis does; how many there were. */
  async function cutTheLines(): Promise<number> {
    const admin = new Redis(REDIS_URL as string);
    const clients = String(await admin.client("LIST")).split("\n");
    const lines = clients.filter(
      (line) => line.includes(`name=ampm-caches`) && line.includes(` db=${REDIS_DB} `),
    );
    for (const line of lines)
      await admin.call("CLIENT", "KILL", "ID", /^id=(\d+)/.exec(line)?.[1] ?? "");
    await admin.quit();
    return lines.length;
  }

  const modules = async () => {
    const entitlements = await api.get(PrincipalService).clientEntitlements(userId);
    if (!entitlements) throw errors.internal("the test's client is not there");
    return entitlements.modules;
  };

  it("opens a plan in the API as soon as the worker has activated it", async () => {
    const { id: planId } = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const { order } = await api.get(SubscriptionsService).create({ accountId, planId }, userId);
    expect(await modules()).not.toContain("hotel_discovery");

    const store = {
      requestId: tag,
      ip: null,
      principal: { type: "system", name: tag },
      access: null,
    } as const;
    const payment = {
      providerRef: order.orderId,
      source: "gateway_webhook",
      actorId: null,
    } as const;
    await requestContext.run(store, () =>
      worker.get(SubscriptionActivationService).activateByProviderRef(payment),
    );

    await vi.waitFor(async () => expect(await modules()).toContain("hotel_discovery"), SOON);
  });

  it("forgets everything when it hears a word it can't read, as a newer AMPM may send, and goes on", async () => {
    const settings = api.get(ConfigService);
    const before = await settings.get("chat.console");
    const speaker = new Redis(process.env["REDIS_URL"] as string);
    try {
      // Changed behind everybody's back, so that only an emptied cache shows it.
      const unassignedAlertMinutes = before.unassignedAlertMinutes + 7;
      const where = { configKey: "chat.console" };
      const row = await prisma.configuration.findFirstOrThrow({ where });
      const value = { ...before, unassignedAlertMinutes };
      await prisma.configuration.update({ where: { id: row.id }, data: { valueJson: value } });
      expect(await settings.get("chat.console")).toEqual(before);
      for (const word of ["not JSON", '{"kind":"new"}']) await speaker.publish("ampm:forget", word);
      await vi.waitFor(async () => expect(await settings.get("chat.console")).toEqual(value), SOON);
      await prisma.configuration.update({
        where: { id: row.id },
        data: { valueJson: before },
      });
      await speaker.publish("ampm:forget", "again");
    } finally {
      await speaker.quit();
    }
  });

  it("hears of a changed setting, also after its line to Redis was cut", async () => {
    const [there, here] = [api.get(ConfigService), worker.get(ConfigService)];
    const before = await there.get("chat.console");
    const minutes = before.unassignedAlertMinutes;
    const change = (unassignedAlertMinutes: number) =>
      requestContext.run({ requestId: tag, ip: null, principal: null, access: null }, () =>
        here.set("chat.console", { ...before, unassignedAlertMinutes }),
      );
    const heard = async (is: number) => {
      const { unassignedAlertMinutes } = await there.get("chat.console");
      expect(unassignedAlertMinutes).toBe(is);
    };
    try {
      await change(minutes + 1);
      await vi.waitFor(() => heard(minutes + 1), SOON);

      // Every process loses its line, and the change is made before anybody listens again.
      expect(await cutTheLines()).toBe(2);
      await change(minutes + 2);
      await vi.waitFor(() => heard(minutes + 2), SOON);
      await change(minutes + 3);
      await vi.waitFor(() => heard(minutes + 3), SOON);
    } finally {
      await change(minutes);
    }
  });
});
