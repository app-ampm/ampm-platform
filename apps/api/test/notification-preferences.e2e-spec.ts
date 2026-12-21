import type { NestExpressApplication } from "@nestjs/platform-express";
import { WHATSAPP_CONSENT_NOTICE } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { NotificationService } from "../src/modules/admin/notification/notification.service.js";
import { startApi } from "./start-api.js";

const CLIENT = "local:client";
const DEMO = "local:demo";
const STAFF = "local:pm";
/** A mobile for the seeded client, who has none, so the opt-in can be tried. */
const MOBILE = "+919800000211";

interface ChannelState {
  readonly channel: string;
  readonly enabled: boolean;
  readonly locked: boolean;
}
interface TopicState {
  readonly topic: string;
  readonly mandatory: boolean;
  readonly channels: ChannelState[];
}

/**
 * Notification preferences end to end (W2 slice 2c, D-211): each person sees the topics offered to
 * them, the mandatory ones locked on; a client turns a channel off and opts in to WhatsApp under the
 * current notice, audited; and the send side honours both, falling back to email without the opt-in.
 */
describe("Notification preferences (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  const users: Record<string, string> = {};
  let clientPhone: string | null = null;

  async function reset(): Promise<void> {
    const ids = Object.values(users);
    await prisma.notificationPreference.deleteMany({ where: { userId: { in: ids } } });
    await prisma.notification.deleteMany({
      where: { recipientId: { in: ids }, templateKey: "enquiry.status_changed" },
    });
    await prisma.user.updateMany({
      where: { id: { in: ids } },
      data: { whatsappOptInAt: null, whatsappConsentVersion: null },
    });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    for (const subject of [CLIENT, DEMO, STAFF]) {
      const user = await prisma.user.findFirstOrThrow({ where: { identitySubject: subject } });
      users[subject] = user.id;
      if (subject === CLIENT) clientPhone = user.phone;
    }
    await reset();
  });

  afterAll(async () => {
    await reset();
    await prisma.user.update({ where: { id: users[CLIENT] }, data: { phone: clientPhone } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;
  const preferences = async (subject: string) =>
    (
      await http()
        .get("/me/notification-preferences")
        .set("authorization", await as(subject))
        .expect(200)
    ).body.data as { topics: TopicState[]; whatsapp: { optedIn: boolean } | null };
  const channel = (topics: TopicState[], topic: string, name: string) =>
    topics.find((t) => t.topic === topic)?.channels.find((c) => c.channel === name);
  const setTopic = async (subject: string, topic: string, body: object) =>
    http()
      .put(`/me/notification-preferences/${topic}`)
      .set("authorization", await as(subject))
      .send(body);

  it("lists each person's topics in order, the mandatory ones locked on", async () => {
    const client = await preferences(CLIENT);
    expect(client.topics.map((t) => t.topic)).toEqual([
      "account",
      "plan",
      "requests",
      "chat",
      "agreements",
    ]);
    expect(channel(client.topics, "plan", "in_app")).toEqual({
      channel: "in_app",
      enabled: true,
      locked: true,
    });
    expect(channel(client.topics, "requests", "whatsapp")).toMatchObject({
      enabled: false,
      locked: true,
    });
    expect(client.whatsapp).toMatchObject({ optedIn: false });
    expect((await preferences(DEMO)).topics.map((t) => t.topic)).toContain("requests");

    const staff = await preferences(STAFF);
    expect(staff.topics.map((t) => t.topic)).toContain("enquiries");
    expect(staff.topics.map((t) => t.topic)).not.toContain("requests");
    expect(staff.whatsapp).toBeNull();
  });

  it("turns a channel off for every event of a topic, and refuses what may not change", async () => {
    const off = await setTopic(CLIENT, "requests", { channel: "email", enabled: false });
    expect(off.status).toBe(200);
    expect(channel(off.body.data.topics, "requests", "email")).toMatchObject({ enabled: false });
    const rows = await prisma.notificationPreference.findMany({
      where: { userId: users[CLIENT], channel: "email" },
    });
    expect(rows.map((row) => row.eventType).sort()).toEqual([
      "enquiry.confirmed",
      "enquiry.opened_for_you",
      "enquiry.status_changed",
      "enquiry.updated",
      "proposal.comment_from_ampm",
      "proposal.shared",
    ]);

    expect((await setTopic(CLIENT, "plan", { channel: "in_app", enabled: false })).status).toBe(
      409,
    );
    expect(
      (await setTopic(CLIENT, "requests", { channel: "whatsapp", enabled: true })).status,
    ).toBe(409);
    expect((await setTopic(CLIENT, "requests", { channel: "sms", enabled: false })).status).toBe(
      400,
    );
    expect((await setTopic(CLIENT, "enquiries", { channel: "email", enabled: false })).status).toBe(
      404,
    );
    expect((await setTopic(STAFF, "leads", { channel: "email", enabled: false })).status).toBe(200);
  });

  it("opts a client in to WhatsApp under the current notice, audited once, and out again", async () => {
    const optIn = async (noticeVersion: string) =>
      http()
        .put("/me/whatsapp-opt-in")
        .set("authorization", await as(CLIENT))
        .send({ noticeVersion });
    await prisma.user.update({ where: { id: users[CLIENT] }, data: { phone: null } });
    expect((await optIn(WHATSAPP_CONSENT_NOTICE.version)).status).toBe(409);
    await prisma.user.update({ where: { id: users[CLIENT] }, data: { phone: MOBILE } });
    expect((await optIn("wa-consent-old")).status).toBe(409);

    const before = await prisma.auditEvent.count({ where: { entityId: users[CLIENT] } });
    const opted = await optIn(WHATSAPP_CONSENT_NOTICE.version);
    expect(opted.status).toBe(200);
    expect(opted.body.data.whatsapp).toMatchObject({
      optedIn: true,
      consentVersion: WHATSAPP_CONSENT_NOTICE.version,
    });
    expect(channel(opted.body.data.topics, "requests", "whatsapp")).toMatchObject({
      enabled: true,
      locked: false,
    });
    expect((await optIn(WHATSAPP_CONSENT_NOTICE.version)).status).toBe(200);
    const audits = await prisma.auditEvent.findMany({
      where: { entityId: users[CLIENT], entityType: "user" },
      orderBy: { occurredAt: "desc" },
      take: 1,
    });
    expect(await prisma.auditEvent.count({ where: { entityId: users[CLIENT] } })).toBe(before + 1);
    expect(audits[0]?.afterJson).toEqual({
      whatsappOptIn: true,
      whatsappConsentVersion: WHATSAPP_CONSENT_NOTICE.version,
    });

    const out = await http()
      .delete("/me/whatsapp-opt-in")
      .set("authorization", await as(CLIENT))
      .expect(200);
    expect(out.body.data.whatsapp).toMatchObject({ optedIn: false, consentVersion: null });
    await http()
      .put("/me/whatsapp-opt-in")
      .set("authorization", await as(STAFF))
      .send({ noticeVersion: WHATSAPP_CONSENT_NOTICE.version })
      .expect(404);
  });

  it("sends WhatsApp by email until the client opts in, and honours a channel turned off", async () => {
    await prisma.notificationPreference.deleteMany({ where: { userId: users[CLIENT] } });
    const notifications = app.get(NotificationService);
    const queue = (channel: "whatsapp" | "email") =>
      notifications.queue({
        recipientType: "user",
        recipientId: users[CLIENT] ?? "",
        channel,
        eventType: "enquiry.status_changed",
        templateKey: "enquiry.status_changed",
      });
    const fallback = await queue("whatsapp");
    if (fallback.suppressed) throw new Error("unexpected suppression");
    const row = await prisma.notification.findFirstOrThrow({
      where: { id: fallback.notificationId },
    });
    expect(row.channel).toBe("email");

    await setTopic(CLIENT, "requests", { channel: "email", enabled: false });
    expect(await queue("email")).toEqual({ suppressed: true });
  });
});
