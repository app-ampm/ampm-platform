import { randomInt, randomUUID } from "node:crypto";

import { ACTIVATION_ERRORS, SIGN_IN_ERRORS } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { AuthToken } from "../src/generated/prisma/client.js";
import { issueInviteToken } from "../src/identity/auth-token.service.js";
import { stepAt, totpAt } from "../src/identity/totp.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
} from "../src/modules/admin/notification/notification.adapter.js";
import { startApi } from "./start-api.js";

// The client's code comes back on screen (D-147): no SMS provider in the test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const PASSWORD = "a long enough passphrase";
const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

/**
 * What signs nobody in: a code, a reset link and an invitation once their time is over, each found the way time
 * leaves them, moved back by its own length and a minute; an account whose authenticator was never set up; and a
 * password in another case. Each is refused as an invalid one is, and nothing changes.
 */
describe("Sign-in once its time is over (e2e)", () => {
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

  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set("X-Forwarded-For", `10.47.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`)
      .send(body);

  const person = (data: { userType: "staff" | "client"; status: "invited" | "active" }) =>
    prisma.user.create({
      data: {
        ...data,
        name: "Tara Timely",
        email: `expiry-${randomUUID()}@example.com`,
        phone: `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`,
      },
    });

  const newestToken = (userId: string, purpose: AuthToken["purpose"]) =>
    prisma.authToken.findFirstOrThrow({
      where: { userId, purpose },
      orderBy: { createdAt: "desc" },
    });

  /** Moves the newest token of a kind back until it ended a minute ago; the minutes it had been good for. */
  async function age(userId: string, purpose: AuthToken["purpose"]): Promise<number> {
    const token = await newestToken(userId, purpose);
    const expiresAt = new Date(Date.now() - MINUTE_MS);
    await prisma.authToken.update({ where: { id: token.id }, data: { expiresAt } });
    // The database and the API each read a clock of their own, a few milliseconds apart.
    return Math.round((token.expiresAt.getTime() - token.createdAt.getTime()) / MINUTE_MS);
  }

  async function invitedStaff() {
    const user = await person({ userType: "staff", status: "invited" });
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, user.id));
    return { id: user.id, email: user.email ?? "", token };
  }

  async function activeStaff() {
    const invited = await invitedStaff();
    const set = await post("/auth/activation/password", {
      token: invited.token,
      password: PASSWORD,
    });
    const secret: string = set.body.data.enrolment.secret;
    const code = totpAt(secret, stepAt(new Date()));
    await post("/auth/activation/confirm", { token: invited.token, code }).expect(200);
    return invited;
  }

  /** The reset link of the email a request for one sends. */
  async function resetToken(email: string): Promise<string> {
    const adapter = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS).for("email");
    const send = vi.spyOn(adapter, "send");
    await post("/auth/password/forgot", { email }).expect(200);
    const link = await vi.waitFor(() => {
      const texts = send.mock.calls.map(([{ content }]) =>
        content.kind === "email" ? content.text : "",
      );
      const found = /reset-password#token=([^\s]+)/.exec(texts.join("\n"))?.[1];
      if (!found) throw new Error("no reset email yet");
      return found;
    });
    send.mockRestore();
    return link;
  }

  it("AC-17.9: refuses a client's code after its five minutes, as it refuses a wrong one", async () => {
    const { id, phone } = await person({ userType: "client", status: "active" });
    const asked = await post("/auth/client/code", { phone }).expect(200);
    expect(await age(id, "otp")).toBe(5);
    const late = await post("/auth/client/sign-in", { phone, code: asked.body.data.screenCode });
    expect(late.status).toBe(401);
    expect(late.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);
  });

  it("AC-17.4: refuses a reset link after its hour, and leaves the password as it was", async () => {
    const { id, email } = await activeStaff();
    const token = await resetToken(email);
    expect(await age(id, "password_reset")).toBe(60);
    const late = await post("/auth/password/reset", { token, password: "an entirely new phrase" });
    expect(late.status).toBe(401);
    expect((await post("/auth/sign-in", { email, password: PASSWORD })).status).toBe(200);
  });

  it("AC-17.4: refuses an invitation after its seven days, to staff and to a client", async () => {
    const staff = await invitedStaff();
    expect(await age(staff.id, "invite")).toBe(7 * DAY_MINUTES);
    const preview = await post("/auth/activation/preview", { token: staff.token });
    expect(preview.status).toBe(401);
    expect(preview.body.error.message).toBe(ACTIVATION_ERRORS.invalidInvite);
    const set = await post("/auth/activation/password", { token: staff.token, password: PASSWORD });
    expect(set.status).toBe(401);

    const client = await person({ userType: "client", status: "invited" });
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, client.id));
    await age(client.id, "invite");
    expect((await post("/auth/activation/client/code", { token })).status).toBe(401);
  });

  it("AC-17.1: signs nobody in who has set a password and no authenticator", async () => {
    const { id, email, token } = await invitedStaff();
    const set = await post("/auth/activation/password", { token, password: PASSWORD }).expect(200);
    expect(JSON.stringify(set.body.data)).not.toMatch(/accessToken|recoveryCodes/);
    const tried = await post("/auth/sign-in", { email, password: PASSWORD });
    expect(tried.status).toBe(401);
    expect(tried.body.error.message).toBe(SIGN_IN_ERRORS.invalidCredentials);
    const user = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(user.status).toBe("invited");
  });

  it("AC-17.6: takes the password in its own case alone", async () => {
    const { email } = await activeStaff();
    const shouted = await post("/auth/sign-in", { email, password: PASSWORD.toUpperCase() });
    expect(shouted.status).toBe(401);
    expect((await post("/auth/sign-in", { email, password: PASSWORD })).status).toBe(200);
  });
});
