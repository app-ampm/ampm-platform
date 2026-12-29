import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { issueInviteToken } from "../src/identity/auth-token.service.js";
import { stepAt, totpAt } from "../src/identity/totp.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";

const PASSWORD = "a long enough passphrase";
const HOUR_MS = 60 * 60_000;

/** How long somebody of the team stays signed in on the phone app (D-415), under AMPM's own sign-in (D-142). */
describe("a sign-in on the phone app (e2e)", () => {
  let day: WeddingDaySuite;
  let email = "";
  let secret = "";
  const post = async (path: string, body: object, headers: Record<string, string> = {}) => {
    const res = await request(day.suite.app.getHttpServer()).post(path).set(headers).send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const codeFor = (offset: number) => totpAt(secret, stepAt(new Date()) + offset);
  const sessionsOf = () =>
    day.suite.prisma.session.findMany({
      where: { user: { email } },
      orderBy: { createdAt: "asc" },
    });

  /** Signs in, and answers how many hours the sign-in lasts at most. */
  const hoursOf = async (isOnPhone: boolean | undefined, headers = {}) => {
    // A code works once: the next one is of a step nobody has used.
    await day.suite.prisma.user.updateMany({ where: { email }, data: { totpLastStep: null } });
    const { challenge } = await post("/auth/sign-in", { email, password: PASSWORD });
    const phone = isOnPhone === undefined ? {} : { isOnPhone };
    await post("/auth/sign-in/code", { challenge, code: codeFor(0), ...phone }, headers);
    const session = (await sessionsOf()).at(-1);
    if (!session) throw new Error("nobody is signed in");
    expect(session.idleTimeoutMinutes).toBe(12 * 60);
    return Math.round((session.expiresAt.getTime() - Date.now()) / HOUR_MS);
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-PhoneSignIn");
    email = `phone-${randomUUID()}@example.com`;
    const { prisma } = day.suite;
    const { id } = await prisma.user.create({
      data: { userType: "staff", name: "Sana Staff", email, status: "invited" },
    });
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, id));
    const { enrolment } = await post("/auth/activation/password", { token, password: PASSWORD });
    secret = enrolment.secret;
    await post("/auth/activation/confirm", { token, code: codeFor(0) });
  });
  afterAll(() => day.suite.close());

  it("lasts three days while it is used, and in a browser twelve hours as ever", async () => {
    expect(await hoursOf(true)).toBe(72);
    expect(await hoursOf(false)).toBe(12);
    // An app from before says nothing of where it is.
    expect(await hoursOf(undefined)).toBe(12);
  });

  it("is as long as in a browser wherever a browser asks, whatever the page says", async () => {
    expect(await hoursOf(true, { origin: "https://app.example.com" })).toBe(12);
    expect(await hoursOf(true, { "sec-fetch-mode": "cors" })).toBe(12);
  });

  it("is as long as in a browser while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect(await hoursOf(true)).toBe(12);
    await day.weddingDay(true);
  });
});
