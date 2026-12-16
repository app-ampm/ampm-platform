import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HotelFormDigestRepository } from "../src/modules/hotels/hotel-form/hotel-form-digest.repository.js";
import {
  HOTEL_FORM_DIGEST_TEMPLATE,
  HotelFormDigestService,
  hotelFormDigestJob,
} from "../src/modules/hotels/hotel-form/hotel-form-digest.service.js";
import {
  requestCalls,
  setFormPolicy,
  startRequestSuite,
  stopRequestSuite,
  type RequestSuite,
} from "./hotel-info-requests-suite.js";

/**
 * The hotel form's daily digest end to end (Slice 14, D-201): the day's request events counted (a test
 * request left out), sent once a day to the Super Admin and Hotel team in-app and by email, figures only.
 */
describe("Hotel form: the daily digest (e2e)", () => {
  let suite: RequestSuite;
  const { create } = requestCalls(() => suite);
  const startedAt = new Date();

  const clearDigests = async (): Promise<void> => {
    await suite.prisma.jobRun.deleteMany({ where: { jobName: hotelFormDigestJob.name } });
    await suite.prisma.notification.deleteMany({
      where: { templateKey: HOTEL_FORM_DIGEST_TEMPLATE, createdAt: { gte: startedAt } },
    });
  };

  beforeAll(async () => {
    suite = await startRequestSuite("e2e-hf-digest-");
    await setFormPolicy(suite, { mode: "on" });
  });

  afterAll(async () => {
    await clearDigests();
    await stopRequestSuite(suite);
  });

  it("counts the day's new requests, leaving a test request out", async () => {
    const digest = suite.app.get(HotelFormDigestRepository);
    const before = await digest.figures(new Date());
    await create("ht", { target: "existing", hotelId: suite.hotelId }).expect(201);
    await create("sa", { target: "existing", hotelId: suite.draftHotelId, isTest: true }).expect(
      201,
    );
    const after = await digest.figures(new Date());
    expect(after.created - before.created).toBe(1);
  });

  it("sends the digest to the Super Admin and Hotel team once a day, figures only", async () => {
    await clearDigests();
    const service = suite.app.get(HotelFormDigestService);
    const now = new Date();
    const first = await service.run(now);
    expect(first.kind).toBe("sent");
    const rows = await suite.prisma.notification.findMany({
      where: { templateKey: HOTEL_FORM_DIGEST_TEMPLATE, createdAt: { gte: startedAt } },
      select: { channel: true, entityId: true },
    });
    expect(new Set(rows.map((row) => row.channel))).toEqual(new Set(["in_app", "email"]));
    expect(rows.every((row) => row.entityId === null)).toBe(true);
    expect(await service.run(now)).toEqual({ kind: "skipped", reason: "already_sent" });
    const runs = await suite.prisma.jobRun.findMany({
      where: { jobName: hotelFormDigestJob.name },
      select: { status: true },
    });
    expect(runs).toEqual([{ status: "succeeded" }]);
  });
});
