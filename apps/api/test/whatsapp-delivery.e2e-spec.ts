import { createHmac, randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { WHATSAPP_WEBHOOK_PATH } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { WebhookSlots } from "../src/common/upload-slot/upload-slots.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { Prisma } from "../src/generated/prisma/client.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationDelivery,
} from "../src/modules/admin/notification/notification.adapter.js";
import { NotificationRepository } from "../src/modules/admin/notification/notification.repository.js";
import { NotificationSender } from "../src/modules/admin/notification/notification-sender.service.js";
import { NotificationService } from "../src/modules/admin/notification/notification.service.js";
import { WhatsappDeliveryService } from "../src/modules/admin/notification/whatsapp-delivery.service.js";
import { whatsappRef } from "../src/modules/admin/notification/whatsapp-events.js";
import { ProviderKeyTry } from "../src/modules/developer/provider-key-try.js";
import { startApi, type TestApi } from "./start-api.js";

/** Made up for the run: the suite hands every message to a stand-in, so nothing here reaches Meta. */
const APP_SECRET = `e2e-${randomUUID()}`;
const VERIFY_TOKEN = `e2e-${randomUUID()}`;
const KEYS = {
  WHATSAPP_ACCESS_TOKEN: "change-me",
  WHATSAPP_PHONE_NUMBER_ID: "100000000000001",
  WHATSAPP_APP_SECRET: APP_SECRET,
  WHATSAPP_VERIFY_TOKEN: VERIFY_TOKEN,
};
const MOBILE = "+919800000212";
const NAME = "Synthetic Client";
const TEMPLATE = "client_account.reinstated";
const HOUR_MS = 60 * 60 * 1000;

/**
 * Meta's delivery reports end to end (D-439): the address registers with the right word alone, only a signed report is
 * stored, once; a message that arrived moves on, and one Meta took and could not deliver goes by email instead.
 */
describe("Meta's WhatsApp delivery reports (e2e)", () => {
  let app: NestExpressApplication;
  let mint: TestApi["mint"];
  let prisma: PrismaService;
  let client: { id: string; email: string };
  let before: object;
  const saved = Object.fromEntries(Object.keys(KEYS).map((key) => [key, process.env[key]]));
  const sent: NotificationDelivery[] = [];
  const refs: string[] = [];

  const http = () => request(app.getHttpServer());
  const register = (query: object) => http().get(WHATSAPP_WEBHOOK_PATH).query(query);
  const post = (raw: string, secret: string | null = APP_SECRET) => {
    const call = http().post(WHATSAPP_WEBHOOK_PATH).set("content-type", "application/json");
    const digest = createHmac("sha256", secret ?? "")
      .update(raw)
      .digest("hex");
    return (secret === null ? call : call.set("x-hub-signature-256", `sha256=${digest}`)).send(raw);
  };
  const status = (id: string, what: string, extra: object = {}) => ({
    ...{ id, status: what, recipient_id: MOBILE.slice(1), ...extra },
    timestamp: String(Math.floor(Date.now() / 1000)),
  });
  const body = (value: object) =>
    JSON.stringify({
      object: "whatsapp_business_account",
      entry: [{ id: "1", changes: [{ field: "messages", value }] }],
    });
  const report = (id: string, what: string, extra: object = {}) =>
    post(body({ statuses: [status(id, what, extra)] })).expect(200);
  const undelivered = { errors: [{ code: 131026, title: "Message undeliverable" }] };

  /** A notice that went to the client on WhatsApp: its row, and the id Meta gave it. */
  async function message(): Promise<{ id: string; wamid: string }> {
    const queued = await app.get(NotificationService).queue({
      ...{ recipientType: "user", recipientId: client.id, channel: "whatsapp" },
      ...{ eventType: "client_account.reinstated", templateKey: TEMPLATE },
      ...{ variables: { name: NAME }, replyTo: "team@example.com" },
    });
    if (queued.suppressed) throw new Error("unexpected suppression");
    return { id: queued.notificationId, wamid: refs.at(-1) ?? "" };
  }
  const rowOf = (id: string) => prisma.notification.findFirstOrThrow({ where: { id } });
  const eventsOf = (wamid: string) =>
    prisma.webhookEvent.findMany({ where: { providerRef: whatsappRef(wamid) } });
  const ways = () => sent.map(({ channel }) => channel);

  beforeAll(async () => {
    Object.assign(process.env, KEYS);
    ({ app, mint } = await startApi((builder) =>
      builder.overrideProvider(ProviderKeyTry).useValue({ run: async () => undefined }),
    ));
    prisma = app.get(PrismaService);
    const contact = { phone: true, whatsappOptInAt: true, whatsappConsentVersion: true } as const;
    const where = { identitySubject: "local:client" };
    const found = await prisma.user.findFirstOrThrow({
      where,
      select: { id: true, email: true, ...contact },
    });
    const { id, email, ...rest } = found;
    client = { id, email };
    before = rest;
    await prisma.user.update({
      where: { id },
      data: { phone: MOBILE, whatsappOptInAt: new Date(), whatsappConsentVersion: "e2e" },
    });
    const adapters = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS);
    vi.spyOn(adapters, "isLive").mockImplementation((way) => way === "whatsapp");
    vi.spyOn(adapters, "isLiveNow").mockImplementation(async (way) => way === "whatsapp");
    vi.spyOn(adapters, "for").mockImplementation((way) => ({
      send: async (delivery) => {
        sent.push(delivery);
        const wamid = `wamid.${randomUUID()}`;
        if (way === "whatsapp") refs.push(wamid);
        return { providerRef: way === "whatsapp" ? whatsappRef(wamid) : `<${wamid}>` };
      },
    }));
  });
  beforeEach(() => {
    sent.length = 0;
  });

  afterAll(async () => {
    await prisma.providerKeySet.deleteMany();
    await prisma.webhookEvent.deleteMany({ where: { provider: "whatsapp" } });
    await prisma.notification.deleteMany({
      where: { recipientId: client.id, templateKey: TEMPLATE },
    });
    await prisma.user.update({ where: { id: client.id }, data: before });
    await app.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("gives Meta its number back for the right verify token alone", async () => {
    const asked = { "hub.mode": "subscribe", "hub.challenge": "1158201444" };
    const answer = await register({ ...asked, "hub.verify_token": VERIFY_TOKEN }).expect(200);
    expect(answer.text).toBe("1158201444");
    expect(answer.headers["content-type"]).toMatch(/^text\/plain/);
    await register({ ...asked, "hub.verify_token": `${VERIFY_TOKEN}x` }).expect(401);
    await register(asked).expect(400);
    const html = { "hub.challenge": "<script>", "hub.verify_token": VERIFY_TOKEN };
    await register({ ...asked, ...html }).expect(400);
  });

  it("refuses a report that is not signed with the app secret, and stores nothing", async () => {
    const { id, wamid } = await message();
    const raw = body({ statuses: [status(wamid, "failed", undelivered)] });
    await post(raw, "another secret").expect(401);
    await post(raw, null).expect(401);
    expect(await eventsOf(wamid)).toEqual([]);
    expect((await rowOf(id)).status).toBe("sent");
    expect(ways()).toEqual(["whatsapp"]);
  });

  it("marks a message delivered, once, and forgets its words", async () => {
    const { id, wamid } = await message();
    const waiting = await rowOf(id);
    expect(waiting).toMatchObject({ status: "sent", data: { $kept: expect.any(String) } });
    expect(JSON.stringify(waiting)).not.toContain(NAME);
    await report(wamid, "sent");
    expect(await eventsOf(wamid)).toEqual([]);
    await report(wamid, "delivered");
    await report(wamid, "delivered");
    const row = await rowOf(id);
    expect(row).toMatchObject({ status: "delivered", data: null });
    expect(row.deliveredAt).toEqual(expect.any(Date));
    expect(await eventsOf(wamid)).toMatchObject([
      { eventType: "message.delivered", status: "processed" },
    ]);
    await report(wamid, "failed", undelivered);
    expect((await rowOf(id)).status).toBe("delivered");
    expect(ways()).toEqual(["whatsapp"]);
  });

  it("takes a message that was read for delivered, since Meta may say no more than that", async () => {
    const { id, wamid } = await message();
    await report(wamid, "read");
    expect((await rowOf(id)).status).toBe("delivered");
  });

  it("sends the notice by email when Meta could not deliver it: one email, whatever comes again", async () => {
    const { id, wamid } = await message();
    await report(wamid, "failed", undelivered);
    await report(wamid, "failed", undelivered);
    expect(ways()).toEqual(["whatsapp", "email"]);
    expect(sent[1]).toMatchObject({
      address: client.email,
      templateKey: TEMPLATE,
      variables: { name: NAME },
      replyTo: "team@example.com",
    });
    expect(await rowOf(id)).toMatchObject({ status: "failed", data: null });
    const emails = await prisma.notification.findMany({
      where: { recipientId: client.id, templateKey: TEMPLATE, channel: "email" },
    });
    expect(emails).toMatchObject([{ status: "sent", data: null }]);
    const events = await eventsOf(wamid);
    expect(events).toMatchObject([{ eventType: "message.failed", status: "processed" }]);
    const stored = JSON.stringify(events);
    for (const personal of [MOBILE.slice(1), wamid, NAME]) expect(stored).not.toContain(personal);
  });

  it("takes in a batch far over the size of any other request", async () => {
    const messages = [await message(), await message()];
    const others = Array.from({ length: 900 }, () => status(`wamid.${randomUUID()}`, "sent"));
    const reports = messages.map(({ wamid }) => status(wamid, "delivered"));
    const raw = body({ statuses: [...others, ...reports] });
    expect(raw.length).toBeGreaterThan(100 * 1024);
    await post(raw).expect(200);
    for (const { id } of messages) expect((await rowOf(id)).status).toBe("delivered");
  });

  it("asks Meta to come again while it reads as many requests as it has room for", async () => {
    const { id, wamid } = await message();
    const raw = body({ statuses: [status(wamid, "delivered")] });
    const slots = app.get(WebhookSlots);
    const held = Array.from({ length: 8 }, (_, each) => slots.tryTake(`ip:${each}`));
    const { headers } = await post(raw).expect(503);
    expect(headers["retry-after"]).toBe("5");
    expect((await rowOf(id)).status).toBe("sent");
    for (const release of held) release?.();
    await post(raw).expect(200);
    expect((await rowOf(id)).status).toBe("delivered");
    expect(slots.inUse()).toBe(0);
  });

  it("stores nothing of what people write to the number, and turns away what is no event of Meta's", async () => {
    const events = await prisma.webhookEvent.count({ where: { provider: "whatsapp" } });
    const written = { from: MOBILE.slice(1), id: `wamid.${randomUUID()}`, text: { body: "Hello" } };
    await post(body({ messages: [written] })).expect(200);
    await post("{}").expect(400);
    await post("not json").expect(400);
    expect(await prisma.webhookEvent.count({ where: { provider: "whatsapp" } })).toBe(events);
  });

  it("leaves alone a message AMPM has no record of", async () => {
    const wamid = `wamid.${randomUUID()}`;
    const aMinuteAgo = String(Math.floor(Date.now() / 1000) - 60);
    const statuses = [{ ...status(wamid, "failed", undelivered), timestamp: aMinuteAgo }];
    await post(body({ statuses })).expect(200);
    expect(await eventsOf(wamid)).toMatchObject([{ status: "ignored" }]);
    expect(sent).toEqual([]);
  });

  it("sends the email all the same when the server stops between writing it down and queueing it", async () => {
    const { id, wamid } = await message();
    const enqueue = vi.spyOn(app.get(NotificationSender), "enqueue");
    enqueue.mockRejectedValueOnce(new Error("stopped"));
    await report(wamid, "failed", undelivered);
    expect(enqueue).toHaveBeenCalledTimes(2);
    enqueue.mockRestore();
    expect(ways()).toEqual(["whatsapp", "email"]);
    expect((await rowOf(id)).status).toBe("failed");
  });

  it("does not bring back words that were erased while the message was on its way", async () => {
    const { id } = await message();
    const repository = app.get(NotificationRepository);
    const patch = { status: "sent", clearData: true, kept: { $kept: "sealed" } } as const;
    await repository.updateStatus(id, patch);
    expect((await rowOf(id)).data).toEqual(patch.kept);
    await prisma.notification.updateMany({ where: { id }, data: { data: Prisma.DbNull } });
    await repository.updateStatus(id, patch);
    expect((await rowOf(id)).data).toBeNull();
  });

  it("forgets the words of a message nobody reported on for a day", async () => {
    const { id, wamid } = await message();
    const deliveries = app.get(WhatsappDeliveryService);
    await deliveries.forgetWords(new Date(Date.now() + 23 * HOUR_MS));
    expect((await rowOf(id)).data).not.toBeNull();
    await deliveries.forgetWords(new Date(Date.now() + 25 * HOUR_MS));
    expect(await rowOf(id)).toMatchObject({ status: "sent", data: null });
    await report(wamid, "failed", undelivered);
    expect((await rowOf(id)).status).toBe("failed");
    expect(ways()).toEqual(["whatsapp"]);
  });

  it("goes by the keys pasted on the Developer page at once, which come both or neither", async () => {
    const pasted = { accessToken: "synthetic", phoneNumberId: "1", appSecret: `new-${APP_SECRET}` };
    const save = async (values: object) =>
      http()
        .put("/admin/developer/keys")
        .set("authorization", `Bearer ${await mint("local:admin")}`)
        .send({ set: "whatsapp", values });
    expect((await save({ ...pasted, verifyToken: null })).status).toBe(400);
    const { status: saved, body: answer } = await save({ ...pasted, verifyToken: "our-word" });
    expect(saved).toBe(200);
    expect(JSON.stringify(answer)).not.toContain(APP_SECRET);
    const asked = { "hub.mode": "subscribe", "hub.challenge": "1", "hub.verify_token": "our-word" };
    await register(asked).expect(200);
    await register({ ...asked, "hub.verify_token": VERIFY_TOKEN }).expect(401);
    const raw = body({ statuses: [] });
    await post(raw, pasted.appSecret).expect(200);
    await post(raw).expect(401);
  });
});
