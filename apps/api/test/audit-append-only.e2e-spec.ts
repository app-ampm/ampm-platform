import type { NestExpressApplication } from "@nestjs/platform-express";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { asOwner } from "./as-owner.js";
import { startApi } from "./start-api.js";

const REFUSED = "audit_events is only ever added to";

/** AC-21.2: the history is only ever added to, and it is the database that says so, to the owner of the table as well. */
describe("The history can't be changed (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let entityId: string;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    entityId = randomUUID();
  });

  const write = (occurredAt: Date, actorUserId: string | null = null) =>
    prisma.auditEvent.create({
      data: {
        ...{ actorUserId, actorType: "system" as const, action: "update" as const, occurredAt },
        ...{ entityType: "e2e_append_only", entityId, afterJson: { note: "as it was" } },
      },
    });
  const kept = () => prisma.auditEvent.findMany({ where: { entityId } });

  it.each([
    ["this month's", new Date()],
    ["one that has no month of its own", new Date("2019-05-05T00:00:00Z")],
  ])("refuses to change an event or to take it away: %s", async (_name, occurredAt) => {
    const event = await write(occurredAt);
    const where = { entityId };
    await asOwner(async ({ auditEvent }) => {
      const change = auditEvent.updateMany({ where, data: { afterJson: { note: "else" } } });
      await expect(change).rejects.toThrow(REFUSED);
      const unsign = auditEvent.updateMany({ where, data: { actorUserId: null } });
      await expect(unsign).rejects.toThrow(REFUSED);
      await expect(auditEvent.deleteMany({ where })).rejects.toThrow(REFUSED);
    });
    expect(await kept()).toEqual([event]);
  });

  it("refuses to be emptied", async () => {
    await write(new Date());
    const empty = asOwner((owner) => owner.$executeRaw`TRUNCATE audit_events`);
    await expect(empty).rejects.toThrow(REFUSED);
    expect(await kept()).toHaveLength(1);
  });

  it("keeps an event whose person is gone, without them", async () => {
    const email = `e2e-append-only-${entityId}@example.com`;
    const user = await prisma.user.create({
      data: { userType: "staff", name: "Asha Rao", email, status: "active" },
    });
    const event = await write(new Date(), user.id);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await kept()).toEqual([{ ...event, actorUserId: null }]);
  });
});
