import type { NestExpressApplication } from "@nestjs/platform-express";
import { CODE_TEMPLATE } from "@ampm/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { NotificationSweep } from "../src/modules/admin/notification/notification-sweep.service.js";
import { startApi } from "./start-api.js";

const MINUTE = 60_000;
/** What these messages are about: a record of the test's own, which they are found and cleared by. */
const ABOUT = "0196a0b0-0000-7000-8000-00000000d452";

/**
 * Messages that were written down and never handed to the queue (D-452), against the migrated test database: each row is
 * made by hand, as a server that stopped at that moment leaves it. Synthetic people only.
 */
describe("Messages that lost their job (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let sweep: NotificationSweep;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    sweep = app.get(NotificationSweep);
  });
  afterEach(async () => {
    await prisma.notification.deleteMany({ where: { entityId: ABOUT } });
  });
  afterAll(async () => {
    await app.close();
  });

  async function left(
    minutesAgo: number,
    data: Partial<Prisma.NotificationUncheckedCreateInput> = {},
  ): Promise<string> {
    const row = await prisma.notification.create({
      data: {
        recipientType: "external",
        recipientId: ABOUT,
        recipientAddress: "guest@example.com",
        entityType: "e2e",
        entityId: ABOUT,
        channel: "email",
        templateKey: CODE_TEMPLATE,
        data: { code: "123456" },
        status: "queued",
        createdAt: new Date(Date.now() - minutesAgo * MINUTE),
        ...data,
      },
    });
    return row.id;
  }
  const standing = (id: string) =>
    prisma.notification.findFirstOrThrow({
      where: { id },
      select: { status: true, data: true, recipientAddress: true },
    });

  it("sends one that was left queued, and leaves nothing of it behind", async () => {
    const id = await left(3);
    await sweep.run();
    expect(await standing(id)).toEqual({ status: "sent", data: null, recipientAddress: null });
  });

  it("leaves one alone that is on its way", async () => {
    const id = await left(1);
    await sweep.run();
    expect((await standing(id)).status).toBe("queued");
  });

  it("never sends a code that has run out, and clears it with its address", async () => {
    const id = await left(6);
    await sweep.run();
    expect(await standing(id)).toEqual({ status: "failed", data: null, recipientAddress: null });
  });

  it("finds them by an index of the waiting ones alone", async () => {
    const found = await prisma.$queryRaw<readonly { readonly indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE indexname = 'notifications_waiting'`;
    expect(found[0]?.indexdef).toMatch(/\(created_at\) WHERE \(status = 'queued'/);
  });
});
