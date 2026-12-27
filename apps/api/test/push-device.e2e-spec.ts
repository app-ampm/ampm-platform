import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { PUSH_TRANSPORT } from "../src/modules/admin/notification/expo-push.transport.js";
import { NotificationService } from "../src/modules/admin/notification/notification.service.js";
import { PushReceiptsService } from "../src/modules/admin/notification/push-receipts.service.js";
import {
  DEVICE_GONE,
  type PushMessage,
  type PushOutcome,
  type PushTransport,
} from "../src/modules/admin/notification/push.adapter.js";
import { SessionService } from "../src/policy/session.service.js";
import { startApi } from "./start-api.js";

const CLIENT = "local:client";
const STAFF = "local:pm";
const PHONE = "ExponentPushToken[e2e-push-phone]";
const TABLET = "ExponentPushToken[e2e-push-tablet]";
const MINUTE = 60_000;

/** Expo, standing in: takes every push, and answers receipts as the test sets them. */
class FakeExpo implements PushTransport {
  readonly sent: { token: string; message: PushMessage }[] = [];
  readonly outcomes = new Map<string, PushOutcome>();

  async send(tokens: readonly string[], message: PushMessage): Promise<readonly PushOutcome[]> {
    return tokens.map((token) => {
      this.sent.push({ token, message });
      return { ok: true, ticketId: `e2e-ticket-${this.sent.length}` };
    });
  }

  async receipts(ids: readonly string[]): Promise<ReadonlyMap<string, PushOutcome>> {
    return new Map([...this.outcomes].filter(([id]) => ids.includes(id)));
  }
}

/**
 * Pushes end to end (W8 slice 8c, D-245) with Expo stood in: a phone registers on the session it is
 * signed in with, hears its person's notices, and is forgotten when that session ends, when someone else
 * signs in on it, or when Expo reports it gone.
 */
describe("Push on a phone (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  const expo = new FakeExpo();
  const users: Record<string, string> = {};

  async function clean(): Promise<void> {
    await prisma.pushToken.deleteMany({ where: { token: { in: [PHONE, TABLET] } } });
    const ids = Object.values(users);
    await prisma.notificationPreference.deleteMany({ where: { userId: { in: ids } } });
    await prisma.notification.deleteMany({
      where: { recipientId: { in: ids }, templateKey: "enquiry.status_changed" },
    });
    expo.sent.length = 0;
    expo.outcomes.clear();
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi((builder) =>
      builder.overrideProvider(PUSH_TRANSPORT).useValue(() => expo),
    ));
    prisma = app.get(PrismaService);
    for (const subject of [CLIENT, STAFF]) {
      const user = await prisma.user.findFirstOrThrow({ where: { identitySubject: subject } });
      users[subject] = user.id;
    }
  });
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await app.close();
  });

  const signIn = async (subject: string) => `Bearer ${await mint(subject)}`;
  const call = (method: "get" | "put" | "delete", bearer: string) =>
    request(app.getHttpServer())[method]("/me/push-device").set("authorization", bearer);
  const register = (bearer: string, token: string) =>
    call("put", bearer).send({ token, platform: "ios" });
  const tokensOf = async (subject: string) =>
    (await prisma.pushToken.findMany({ where: { userId: users[subject] } })).map((r) => r.token);
  const tell = (subject: string) =>
    app.get(NotificationService).queue({
      recipientType: "user",
      recipientId: users[subject] ?? "",
      channel: "in_app",
      eventType: "enquiry.status_changed",
      templateKey: "enquiry.status_changed",
    });

  it("registers the phone signed in on, for a client and for staff, and turns it off", async () => {
    for (const subject of [CLIENT, STAFF]) {
      const bearer = await signIn(subject);
      expect((await call("get", bearer).expect(200)).body.data).toEqual({
        available: true,
        registered: false,
      });
      expect((await register(bearer, PHONE).expect(200)).body.data.registered).toBe(true);
      expect((await call("delete", bearer).expect(200)).body.data.registered).toBe(false);
      expect(await tokensOf(subject)).toEqual([]);
    }
  });

  it("refuses what is not an Expo token, and a caller who is not signed in", async () => {
    const bearer = await signIn(CLIENT);
    await register(bearer, "https://evil.example.test").expect(400);
    await request(app.getHttpServer()).get("/me/push-device").expect(401);
  });

  it("pushes a notice to each of the person's phones until they turn the topic's push off", async () => {
    const bearer = await signIn(CLIENT);
    await register(bearer, PHONE).expect(200);
    await register(await signIn(CLIENT), TABLET).expect(200);
    await tell(CLIENT);
    expect(expo.sent.map((push) => push.token).sort()).toEqual([PHONE, TABLET].sort());

    await request(app.getHttpServer())
      .put("/me/notification-preferences/requests")
      .set("authorization", bearer)
      .send({ channel: "push", enabled: false })
      .expect(200);
    await tell(CLIENT);
    expect(expo.sent).toHaveLength(2);
  });

  it("moves a phone to whoever signs in on it, and replaces a session's old token", async () => {
    await register(await signIn(CLIENT), PHONE).expect(200);
    const staff = await signIn(STAFF);
    await register(staff, PHONE).expect(200);
    expect(await tokensOf(CLIENT)).toEqual([]);
    await register(staff, TABLET).expect(200);
    expect(await tokensOf(STAFF)).toEqual([TABLET]);
  });

  it("forgets the phone on sign-out, and every phone when the person's sessions end", async () => {
    const phone = await signIn(CLIENT);
    await register(phone, PHONE).expect(200);
    await register(await signIn(CLIENT), TABLET).expect(200);
    await request(app.getHttpServer())
      .post("/auth/sign-out")
      .set("authorization", phone)
      .expect((response) => expect(response.status).toBeLessThan(300));
    expect(await tokensOf(CLIENT)).toEqual([TABLET]);

    await app.get(SessionService).revokeAllForUser(users[CLIENT] ?? "", "e2e");
    expect(await tokensOf(CLIENT)).toEqual([]);
  });

  it("forgets a phone Expo's receipt reports gone, once the receipt is due", async () => {
    await register(await signIn(CLIENT), PHONE).expect(200);
    await tell(CLIENT);
    expo.outcomes.set("e2e-ticket-1", { ok: false, code: DEVICE_GONE });
    const receipts = app.get(PushReceiptsService);
    await receipts.check(new Date(Date.now() - MINUTE));
    expect(await tokensOf(CLIENT)).toEqual([PHONE]);
    await receipts.check(new Date(Date.now() + 16 * MINUTE));
    expect(await tokensOf(CLIENT)).toEqual([]);
  });

  it("keeps a phone whose push arrived, and drops a push Expo never answered for", async () => {
    await register(await signIn(CLIENT), PHONE).expect(200);
    await tell(CLIENT);
    await tell(CLIENT);
    expo.outcomes.set("e2e-ticket-1", { ok: true, ticketId: "e2e-ticket-1" });
    const receipts = app.get(PushReceiptsService);
    const waiting = () => prisma.pushTicket.count({ where: { pushToken: { token: PHONE } } });
    await receipts.check(new Date(Date.now() + 16 * MINUTE));
    expect(await waiting()).toBe(1);
    await receipts.check(new Date(Date.now() + 25 * 60 * MINUTE));
    expect(await waiting()).toBe(0);
    expect(await tokensOf(CLIENT)).toEqual([PHONE]);
  });
});
