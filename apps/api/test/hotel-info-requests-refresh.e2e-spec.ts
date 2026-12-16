import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HotelInfoRequestReminderService } from "../src/modules/hotels/hotel-info-request-reminder.service.js";
import {
  newSuiteHotel,
  requestCalls,
  setFormPolicy,
  startRequestSuite,
  stopRequestSuite,
  type RequestSuite,
  type Role,
} from "./hotel-info-requests-suite.js";

const RECIPIENT = "sales@synthetic-hotel.example";
const DAY_MS = 86_400_000;

/**
 * Refresh and reminders end to end (Slice 14, D-201): bulk refresh requests, one per hotel through the
 * single create path, each carrying over the recipient of the hotel's latest request and skipping a hotel
 * that holds a live one; staff's Remind; and the daily reminder job, once per link (no code) and once per
 * expiry (three days before), never within a day of another reminder.
 */
describe("Hotel information requests: bulk refresh and reminders (e2e)", () => {
  let suite: RequestSuite;
  const { create, revoke, get } = requestCalls(() => suite);
  const http = () => request(suite.app.getHttpServer());
  const bulk = (role: Role, body: object) =>
    http()
      .post("/hotels-admin/info-requests/bulk")
      .set("Authorization", suite.bearer[role])
      .send(body);
  const remind = (role: Role, id: string) =>
    http()
      .post(`/hotels-admin/info-requests/${id}/remind`)
      .set("Authorization", suite.bearer[role])
      .send({});

  const reminders = (requestId: string) =>
    suite.prisma.hotelInfoRequestEvent.findMany({
      where: { requestId, eventType: "reminder_sent" },
      orderBy: { occurredAt: "asc" },
    });

  /** A hotel with a request, its recipient entered, not emailed (so only a reminder is). */
  async function requestWithRecipient(suffix: string): Promise<string> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "active" });
    const body = { target: "existing", hotelId, recipientEmail: RECIPIENT };
    return (await create("ht", body).expect(201)).body.data.request.id;
  }

  beforeAll(async () => {
    suite = await startRequestSuite("e2e-hir-refresh-");
    await setFormPolicy(suite, { mode: "on" });
  });

  afterAll(async () => {
    await stopRequestSuite(suite);
  });

  it("creates a refresh request per hotel, carrying over the recipient and skipping a live one", async () => {
    const carried = await newSuiteHotel(suite, "bulk-carried", { status: "active" });
    const earlier = await create("ht", {
      target: "existing",
      hotelId: carried,
      recipientName: "Asha Rao",
      recipientEmail: RECIPIENT,
    }).expect(201);
    await revoke("ht", earlier.body.data.request.id, { reason: "Season over" }).expect(200);
    const fresh = await newSuiteHotel(suite, "bulk-fresh", { status: "active" });
    const held = await newSuiteHotel(suite, "bulk-held", { status: "active" });
    const live = (await create("ht", { target: "existing", hotelId: held }).expect(201)).body.data;
    const unknown = randomUUID();

    const res = await bulk("ht", {
      hotelIds: [carried, fresh, held, unknown],
      emailIt: true,
    }).expect(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const [a, b, c, d] = res.body.data.items;
    expect(a).toMatchObject({
      hotelId: carried,
      outcome: "created",
      email: "queued",
      hasRecipient: true,
    });
    expect(a.link.url).toContain("#k=hfl_");
    expect(b).toMatchObject({
      hotelId: fresh,
      outcome: "created",
      email: "not_requested",
      hasRecipient: false,
    });
    expect(c).toEqual({
      hotelId: held,
      hotelName: "E2E Request Hotel bulk-held",
      outcome: "skipped",
      reason: "live_request",
      reference: live.request.reference,
    });
    expect(d).toEqual({
      hotelId: unknown,
      hotelName: null,
      outcome: "skipped",
      reason: "unknown_hotel",
      reference: null,
    });

    const made = await suite.prisma.hotelInfoRequest.findUniqueOrThrow({
      where: { id: a.requestId },
    });
    expect(made).toMatchObject({
      kind: "refresh",
      recipientName: "Asha Rao",
      recipientEmail: RECIPIENT,
      isTest: false,
    });
    const audits = await suite.prisma.auditEvent.count({
      where: { entityId: { in: [a.requestId, b.requestId] }, action: "share" },
    });
    expect(audits).toBe(2);
  });

  it("refuses a reader without the create key, a hotel listed twice, and too many hotels", async () => {
    const id = suite.hotelId;
    await bulk("sm", { hotelIds: [id] }).expect(403);
    await bulk("ht", { hotelIds: [id, id] }).expect(400);
    const many = Array.from({ length: 26 }, () => randomUUID());
    await bulk("sa", { hotelIds: many }).expect(400);
  });

  it("reminds by hand once a day, recording who and why, and never a request staff may not remind", async () => {
    const id = await requestWithRecipient("remind");
    const res = await remind("ht", id).expect(200);
    expect(res.body.data.email).toBe("queued");
    const [event, ...more] = await reminders(id);
    expect(more).toEqual([]);
    expect(event).toMatchObject({
      actorKind: "staff",
      detail: { reason: "manual", generation: 1 },
    });
    const email = await suite.prisma.notification.findFirstOrThrow({
      where: { recipientId: id, templateKey: "hotel_form.reminder" },
    });
    expect(email).toMatchObject({ recipientType: "external", channel: "email" });
    await remind("ht", id).expect(409);
    await remind("sm", id).expect(403);

    const bare = await newSuiteHotel(suite, "remind-bare", { status: "active" });
    const noRecipient = (await create("ht", { target: "existing", hotelId: bare }).expect(201)).body
      .data.request.id;
    await remind("ht", noRecipient).expect(400);
    const gone = await requestWithRecipient("remind-revoked");
    await revoke("ht", gone, { reason: "Not needed" }).expect(200);
    await remind("ht", gone).expect(409);
    await remind("ht", randomUUID()).expect(404);
  });

  it("the daily job reminds a link with no code after a week, and one three days from expiry, once each", async () => {
    const quiet = await requestWithRecipient("job-quiet");
    const now = new Date();
    await suite.prisma.hotelInfoRequest.update({
      where: { id: quiet },
      data: { linkIssuedAt: new Date(now.getTime() - 8 * DAY_MS) },
    });
    const ending = await requestWithRecipient("job-ending");
    await suite.prisma.hotelInfoRequest.update({
      where: { id: ending },
      data: { expiresAt: new Date(now.getTime() + 2 * DAY_MS) },
    });
    const job = suite.app.get(HotelInfoRequestReminderService);
    await job.runDue(now);
    const [noCode] = await reminders(quiet);
    expect(noCode).toMatchObject({ actorKind: "system", detail: { reason: "no_code" } });
    const [expiring] = await reminders(ending);
    expect(expiring).toMatchObject({ actorKind: "system", detail: { reason: "expiring_soon" } });

    await job.runDue(new Date(now.getTime() + 2 * 3_600_000));
    expect(await reminders(quiet)).toHaveLength(1);
    expect(await reminders(ending)).toHaveLength(1);
    const detail = await get("ht", quiet).expect(200);
    expect(detail.body.data.events[0]).toMatchObject({ eventType: "reminder_sent" });
  });

  it("the daily job queues and records nothing while the form is off, and reminds once it is on", async () => {
    const waiting = await requestWithRecipient("job-off");
    const now = new Date();
    await suite.prisma.hotelInfoRequest.update({
      where: { id: waiting },
      data: { linkIssuedAt: new Date(now.getTime() - 8 * DAY_MS) },
    });
    const queued = () =>
      suite.prisma.notification.count({
        where: { entityId: waiting, templateKey: "hotel_form.reminder" },
      });
    const job = suite.app.get(HotelInfoRequestReminderService);
    await setFormPolicy(suite, { mode: "off" });
    try {
      await job.runDue(now);
      expect(await reminders(waiting)).toEqual([]);
      expect(await queued()).toBe(0);
    } finally {
      await setFormPolicy(suite, { mode: "on" });
    }
    await job.runDue(now);
    expect(await reminders(waiting)).toHaveLength(1);
    expect(await queued()).toBe(1);
  });
});
