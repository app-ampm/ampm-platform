import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { SESSION_TOTAL_MS } from "../src/modules/guests/rsvp/rsvp-session-rules.js";
import {
  OldRowsService,
  oldRowsJob,
  ROWS_KEPT_DAYS,
} from "../src/modules/admin/old-rows/old-rows.service.js";
import { startApi } from "./start-api.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const JOB = "e2e.old_rows";
const PROVIDER = "e2e-old-rows";
/** The one word of Razorpay's that this suite leaves behind for a moment. */
const PAID = `${PROVIDER}-paid`;
/** Far from now, so that no other suite's rows are old at it. */
const NOW = new Date("2020-06-01T02:45:00Z");
const daysBefore = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

/** What AMPM's own machinery wrote down goes after ninety days, and the run says what it removed. */
describe("The nightly clean-up of old rows (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await prisma.emailSuppression.deleteMany({ where: { address: { startsWith: PROVIDER } } });
    await prisma.jobRun.deleteMany({ where: { jobName: JOB } });
    await prisma.jobRun.deleteMany({ where: { jobName: oldRowsJob.name, startedAt: { lt: NOW } } });
    await prisma.webhookEvent.deleteMany({ where: { provider: PROVIDER } });
    await prisma.webhookEvent.deleteMany({ where: { eventId: PAID } });
    await prisma.guestSession.deleteMany({ where: { sessionTokenHash: { startsWith: PROVIDER } } });
    await prisma.rsvpToken.deleteMany({ where: { tokenHash: PROVIDER } });
    await app.close();
  });

  const run = (key: string, createdAt: Date) => ({
    jobName: JOB,
    idempotencyKey: key,
    startedAt: createdAt,
    createdAt,
  });
  const event = (eventId: string, receivedAt: Date) => ({
    provider: PROVIDER,
    eventId,
    eventType: "test",
    payload: { to: "somebody" },
    receivedAt,
    createdAt: receivedAt,
  });

  it("removes what is older than ninety days, and nothing younger", async () => {
    await prisma.jobRun.createMany({
      data: [
        run("old", daysBefore(ROWS_KEPT_DAYS + 1)),
        run("young", daysBefore(ROWS_KEPT_DAYS - 1)),
      ],
    });
    await prisma.webhookEvent.createMany({
      data: [
        event("old", daysBefore(ROWS_KEPT_DAYS + 1)),
        event("young", daysBefore(ROWS_KEPT_DAYS - 1)),
      ],
    });
    const household = await prisma.familyGroup.findFirstOrThrow({
      select: { id: true, projectId: true },
    });
    const link = await prisma.rsvpToken.create({
      data: {
        projectId: household.projectId,
        familyGroupId: household.id,
        linkScope: "household",
        tokenHash: PROVIDER,
        revokedAt: NOW,
      },
      select: { id: true },
    });
    const session = (name: string, at: Date) => ({
      projectId: household.projectId,
      rsvpTokenId: link.id,
      familyGroupId: household.id,
      sessionTokenHash: `${PROVIDER}-${name}`,
      startedAt: at,
      lastSeenAt: at,
    });
    await prisma.guestSession.createMany({
      data: [
        session("old", daysBefore(ROWS_KEPT_DAYS + 1)),
        session("young", daysBefore(ROWS_KEPT_DAYS - 1)),
      ],
    });

    const removed = await app.get(OldRowsService).run(NOW);

    expect(removed).toEqual({ jobRuns: 1, webhookEvents: 1, guestSessions: 1 });
    const runs = await prisma.jobRun.findMany({ where: { jobName: JOB } });
    expect(runs.map(({ idempotencyKey }) => idempotencyKey)).toEqual(["young"]);
    const events = await prisma.webhookEvent.findMany({ where: { provider: PROVIDER } });
    expect(events.map(({ eventId }) => eventId)).toEqual(["young"]);
    const sessions = await prisma.guestSession.findMany({
      where: { sessionTokenHash: { startsWith: PROVIDER } },
    });
    expect(sessions.map(({ sessionTokenHash }) => sessionTokenHash)).toEqual([`${PROVIDER}-young`]);
  });

  it("writes down what it removed", async () => {
    const last = await prisma.jobRun.findFirstOrThrow({
      where: { jobName: oldRowsJob.name },
      orderBy: { createdAt: "desc" },
    });
    expect(last).toMatchObject({
      status: "succeeded",
      detailJson: { jobRuns: 1, webhookEvents: 1, guestSessions: 1 },
    });
  });

  it("keeps what Razorpay said of a payment, which may be all AMPM knows of the money", async () => {
    const said = { ...event(PAID, daysBefore(ROWS_KEPT_DAYS + 1)), provider: "razorpay" };
    await prisma.webhookEvent.create({ data: said });
    await app.get(OldRowsService).run(NOW);
    expect(await prisma.webhookEvent.count({ where: { eventId: PAID } })).toBe(1);
  });

  it("leaves an address AMPM no longer writes to on that list, without the report that put it there", async () => {
    const { id } = await prisma.webhookEvent.create({
      data: event("bounced", daysBefore(ROWS_KEPT_DAYS + 1)),
      select: { id: true },
    });
    const address = `${PROVIDER}@example.test`;
    await prisma.emailSuppression.create({
      data: { address, reason: "bounced", webhookEventId: id },
    });
    await app.get(OldRowsService).run(NOW);
    expect(await prisma.emailSuppression.findFirstOrThrow({ where: { address } })).toMatchObject({
      webhookEventId: null,
    });
  });

  it("only ever removes a guest's session that opens nothing any more", () => {
    expect(ROWS_KEPT_DAYS * DAY_MS).toBeGreaterThan(SESSION_TOTAL_MS);
  });
});
