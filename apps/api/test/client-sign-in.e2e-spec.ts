import { randomInt, randomUUID } from "node:crypto";

import { ACTIVATION_ERRORS, SIGN_IN_ERRORS } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { issueInviteToken } from "../src/identity/auth-token.service.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationDelivery,
} from "../src/modules/admin/notification/notification.adapter.js";
import { startApi } from "./start-api.js";

// This suite runs with the temporary on-screen code on (D-147), so it can also check the code the SMS
// carries matches the one shown. Each e2e file runs in its own worker, so no other suite sees it.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

/**
 * Client sign-in and activation by a one-time code to the mobile on file (D-147), end to end: the code
 * goes out by SMS and by email (and, here, back to the screen); it works once; five wrong tries burn it;
 * a number with no client gets the same answer and no SMS; asking again within 30 seconds is refused;
 * staff accounts never sign in this way; an invited client activates with a code to the mobile on file;
 * guesses sent at once share a code's five tries; no activation lands on a mobile another client has.
 */
describe("Client sign-in by mobile code (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let ipSeq = 0;

  beforeAll(async () => {
    ({ app } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const freshIp = () => `10.43.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).set("X-Forwarded-For", freshIp()).send(body);
  const me = (bearer: string) =>
    request(app.getHttpServer()).get("/me").set("authorization", `Bearer ${bearer}`);
  const freshPhone = () => `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;

  /** Records every message the API hands the adapters by SMS and email until `stop`. */
  function watchCodes() {
    const sent: NotificationDelivery[] = [];
    const adapters = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS);
    const spies = [...new Set([adapters.for("sms"), adapters.for("email")])].map((adapter) => {
      const send = adapter.send.bind(adapter);
      return vi.spyOn(adapter, "send").mockImplementation(async (delivery) => {
        sent.push(delivery);
        return send(delivery);
      });
    });
    const to = async (address: string): Promise<NotificationDelivery> => {
      await vi.waitFor(() => expect(sent.some((d) => d.address === address)).toBe(true));
      const found = sent.find((d) => d.address === address);
      if (!found) throw new Error("no message");
      return found;
    };
    return { sent, to, stop: () => spies.forEach((spy) => spy.mockRestore()) };
  }

  async function client(status: "active" | "invited", phone: string | null = freshPhone()) {
    const email = `client-${randomUUID()}@example.com`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        status,
        name: "Cara Client",
        email,
        phone,
        identitySubject: status === "active" ? `local:otp-${randomUUID()}` : null,
      },
      select: { id: true },
    });
    return { id: user.id, phone, email };
  }

  it("signs an active client in with the code that goes to their mobile and email, also shown on screen", async () => {
    const { phone, email } = await client("active");
    const codes = watchCodes();
    const asked = await post("/auth/client/code", { phone });
    expect(asked.status).toBe(200);
    expect(asked.body.data).toEqual({
      expiresInSeconds: 300,
      resendAfterSeconds: 30,
      by: ["sms", "email"],
      screenCode: expect.stringMatching(/^\d{6}$/),
    });
    const code: string = asked.body.data.screenCode;
    const delivery = await codes.to(phone ?? "");
    const emailed = await codes.to(email);
    codes.stop();
    expect(delivery.templateKey).toBe("auth.client_otp");
    expect(delivery.variables).toEqual({ code });
    expect(delivery.content).toEqual({ kind: "sms", text: expect.stringContaining(code) });
    // One code for both, whichever they read first (D-442).
    expect(emailed).toMatchObject({ templateKey: "auth.client_otp", variables: { code } });
    const granted = await post("/auth/client/sign-in", { phone, code });
    expect(granted.status).toBe(200);
    expect((await me(granted.body.data.accessToken)).status).toBe(200);
    // A code works once.
    const again = await post("/auth/client/sign-in", { phone, code });
    expect(again.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
  });

  it("signs them in by the email on file as well, and holds the two to one count (D-442)", async () => {
    const { phone, email } = await client("active");
    const asked = await post("/auth/client/code", { email: email.toUpperCase() });
    expect(asked.status).toBe(200);
    const { screenCode: code } = asked.body.data;
    // The code is the account's, so it works with either address.
    expect((await post("/auth/client/sign-in", { phone, code })).status).toBe(200);
    expect((await post("/auth/client/code", {})).status).toBe(400);
    expect((await post("/auth/client/code", { phone, email })).status).toBe(400);
    const unknown = await post("/auth/client/code", { email: `no-${randomUUID()}@example.com` });
    expect(unknown.body.data).toEqual({
      ...{ expiresInSeconds: 300, resendAfterSeconds: 30, by: ["sms", "email"] },
    });
  });

  it("signs a client on a mobile from abroad in (D-442)", async () => {
    const abroad = `+447${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
    const { phone } = await client("active", abroad);
    const { screenCode: code } = (await post("/auth/client/code", { phone })).body.data;
    expect((await post("/auth/client/sign-in", { phone, code })).status).toBe(200);
  });

  it("accepts the ten digits without +91, as the form sends them", async () => {
    const { phone } = await client("active");
    const local = (phone ?? "").slice(3);
    const asked = await post("/auth/client/code", { phone: local });
    const granted = await post("/auth/client/sign-in", {
      phone: local,
      code: asked.body.data.screenCode,
    });
    expect(granted.status).toBe(200);
  });

  it("answers the same for a number with no client, without a code, and texts nobody", async () => {
    const phone = freshPhone();
    const codes = watchCodes();
    const asked = await post("/auth/client/code", { phone });
    codes.stop();
    expect(asked.status).toBe(200);
    expect(asked.body.data).toEqual({
      ...{ expiresInSeconds: 300, resendAfterSeconds: 30, by: ["sms", "email"] },
    });
    expect(codes.sent.some((d) => d.address === phone)).toBe(false);
    const tried = await post("/auth/client/sign-in", { phone, code: "123456" });
    expect(tried.status).toBe(401);
    expect(tried.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
  });

  it("sends a code to a demo login Sales granted, and to none that nobody did", async () => {
    const staff = await prisma.user.findFirstOrThrow({ where: { userType: "staff" } });
    const demo = async (createdBy: string | null) => {
      const phone = freshPhone();
      const email = `demo-otp-${randomUUID()}@demo.ampm.invalid`;
      const data = { userType: "demo", status: "active", name: "Demo", email, phone } as const;
      const { id } = await prisma.user.create({
        data: { ...data, createdBy, identitySubject: `local:demo-otp-${randomUUID()}` },
      });
      const { screenCode } = (await post("/auth/client/code", { phone })).body.data;
      await prisma.authToken.deleteMany({ where: { userId: id } });
      await prisma.user.delete({ where: { id } });
      return screenCode;
    };
    expect(await demo(staff.id)).toMatch(/^\d{6}$/);
    expect(await demo(null)).toBeUndefined();
  });

  it("burns a code after five wrong tries", async () => {
    const { phone } = await client("active");
    const { screenCode } = (await post("/auth/client/code", { phone })).body.data;
    const wrong = screenCode === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i += 1) {
      const tried = await post("/auth/client/sign-in", { phone, code: wrong });
      expect(tried.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
    }
    const late = await post("/auth/client/sign-in", { phone, code: screenCode });
    expect(late.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
  });

  it("shares a code's five tries between guesses sent at once", async () => {
    const { id, phone } = await client("active");
    const { screenCode } = (await post("/auth/client/code", { phone })).body.data;
    const wrong = screenCode === "000000" ? "111111" : "000000";
    const guesses = await Promise.all(
      Array.from({ length: 12 }, () => post("/auth/client/sign-in", { phone, code: wrong })),
    );
    expect(guesses.every((g) => g.status === 401)).toBe(true);
    const row = await prisma.authToken.findFirstOrThrow({
      where: { userId: id, purpose: "otp" },
      orderBy: { createdAt: "desc" },
    });
    expect(row.attempts).toBe(5);
    expect(row.usedAt).not.toBeNull();
    const late = await post("/auth/client/sign-in", { phone, code: screenCode });
    expect(late.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
  });

  it("refuses another code for the same number within 30 seconds, known or not", async () => {
    const { phone } = await client("active");
    expect((await post("/auth/client/code", { phone })).status).toBe(200);
    const again = await post("/auth/client/code", { phone });
    expect(again.status).toBe(429);
    expect(again.body.error.message).toBe(SIGN_IN_ERRORS.clientCodeTooSoon);
    const unknown = freshPhone();
    await post("/auth/client/code", { phone: unknown });
    expect((await post("/auth/client/code", { phone: unknown })).status).toBe(429);
  });

  it("never signs a staff account in by mobile code", async () => {
    const phone = freshPhone();
    await prisma.user.create({
      data: {
        userType: "staff",
        status: "active",
        name: "Sana Staff",
        email: `s-${randomUUID()}@example.com`,
        phone,
      },
    });
    const asked = await post("/auth/client/code", { phone });
    expect(asked.body.data).toEqual({
      ...{ expiresInSeconds: 300, resendAfterSeconds: 30, by: ["sms", "email"] },
    });
  });

  it("activates an invited client with a code to the mobile on file, then signs them in", async () => {
    const invited = await client("invited");
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, invited.id));
    const preview = await post("/auth/activation/preview", { token });
    expect(preview.body.data.userType).toBe("client");
    const sent = await post("/auth/activation/client/code", { token });
    expect(sent.status).toBe(200);
    expect(sent.body.data.maskedPhone).toBe(`+91 ••••• •${(invited.phone ?? "").slice(-4)}`);
    const confirmed = await post("/auth/activation/client/confirm", {
      token,
      code: sent.body.data.screenCode,
    });
    expect(confirmed.status).toBe(200);
    expect((await me(confirmed.body.data.accessToken)).status).toBe(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: invited.id } });
    expect(user).toMatchObject({ status: "active", identitySubject: `ampm:${invited.id}` });
    const reused = await post("/auth/activation/client/code", { token });
    expect(reused.status).toBe(401);
    expect(reused.body.error.message).toBe(ACTIVATION_ERRORS.invalidInvite);
  });

  it("refuses to activate onto a mobile another active client already has", async () => {
    const taken = await client("active");
    const invited = await client("invited", taken.phone);
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, invited.id));
    const sent = await post("/auth/activation/client/code", { token });
    expect(sent.status).toBe(409);
    expect(sent.body.error.message).toBe(SIGN_IN_ERRORS.mobileInUse);
  });

  it("activates an invited client who gave AMPM only an email (D-442)", async () => {
    const invited = await client("invited", null);
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, invited.id));
    const sent = await post("/auth/activation/client/code", { token });
    expect(sent.status).toBe(200);
    expect(sent.body.data.maskedPhone).toBeNull();
    const code = sent.body.data.screenCode;
    expect((await post("/auth/activation/client/confirm", { token, code })).status).toBe(200);
  });

  it("keeps staff invitations on the password and authenticator activation", async () => {
    const user = await prisma.user.create({
      data: {
        userType: "staff",
        status: "invited",
        name: "Sana Staff",
        email: `s-${randomUUID()}@example.com`,
        phone: freshPhone(),
      },
      select: { id: true },
    });
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, user.id));
    expect((await post("/auth/activation/client/code", { token })).status).toBe(400);
  });
});
