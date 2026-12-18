import { randomInt, randomUUID } from "node:crypto";

import { CONFIG_REGISTRY, LEGAL_CONSENT_STALE } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

// The client sign-in below reads the code from the answer (D-147's temporary on-screen code).
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const HOUR_S = 3600;
const BASELINE = CONFIG_REGISTRY["legal.versions"].default;

/**
 * Consent to the privacy notice and the terms, and "Remember this device" (D-231), end to end: a person
 * who never accepted is asked; accepting records a row with the versions shown and an audit; versions
 * no longer in force are refused; a repeat writes nothing; the Super Admin moving a version asks again,
 * keeping the earlier row; a client's token lasts 30 days only when the device is remembered.
 */
describe("Legal consent and remembered devices (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let ipSeq = 0;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.configuration.updateMany({
      where: { configKey: "legal.versions" },
      data: { valueJson: BASELINE },
    });
    await app.close();
  });

  const server = () => app.getHttpServer();
  const freshIp = () => `10.47.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
  const status = (bearer: string) =>
    request(server()).get("/me/legal-consent").set("authorization", `Bearer ${bearer}`);
  const accept = (bearer: string, body: object) =>
    request(server())
      .post("/me/legal-consent")
      .set("authorization", `Bearer ${bearer}`)
      .set("X-Forwarded-For", freshIp())
      .send(body);
  const setVersions = (bearer: string, value: object) =>
    request(server())
      .put("/admin/configurations/legal.versions")
      .set("authorization", `Bearer ${bearer}`)
      .send({ value });

  async function activeClient(): Promise<{ id: string; phone: string }> {
    const phone = `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        status: "active",
        name: "Cara Consent",
        email: `consent-${randomUUID()}@example.com`,
        phone,
        identitySubject: `local:consent-${randomUUID()}`,
      },
      select: { id: true },
    });
    return { id: user.id, phone };
  }

  async function signIn(phone: string, rememberDevice?: boolean): Promise<string> {
    const post = (path: string, body: object) =>
      request(server()).post(path).set("X-Forwarded-For", freshIp()).send(body);
    const { screenCode } = (await post("/auth/client/code", { phone })).body.data;
    const body =
      rememberDevice === undefined
        ? { phone, code: screenCode }
        : { phone, code: screenCode, rememberDevice };
    const granted = await post("/auth/client/sign-in", body);
    expect(granted.status).toBe(200);
    return granted.body.data.accessToken;
  }

  /** Seconds between the token's issue and its expiry, from its payload. */
  function lifetime(token: string): number {
    const payload: unknown = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
    );
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("exp" in payload) ||
      !("iat" in payload)
    ) {
      throw new Error("no exp/iat");
    }
    return Number(payload.exp) - Number(payload.iat);
  }

  it("asks a client who never accepted, records the versions shown, and stops asking", async () => {
    const { id, phone } = await activeClient();
    const token = await signIn(phone, true);
    const before = await status(token).expect(200);
    expect(before.body.data).toEqual({
      privacyVersion: BASELINE.privacy,
      termsVersion: BASELINE.terms,
      acceptedPrivacyVersion: null,
      acceptedTermsVersion: null,
      required: true,
    });

    const stale = await accept(token, { privacyVersion: "1999-01", termsVersion: BASELINE.terms });
    expect(stale.status).toBe(409);
    expect(stale.body.error.message).toBe(LEGAL_CONSENT_STALE);

    const versions = { privacyVersion: BASELINE.privacy, termsVersion: BASELINE.terms };
    const accepted = await accept(token, versions).expect(200);
    expect(accepted.body.data.required).toBe(false);
    await accept(token, versions).expect(200);
    const rows = await prisma.legalAcceptance.findMany({ where: { userId: id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject(versions);
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "legal_acceptance", entityId: rows[0]?.id },
    });
    expect(audit?.action).toBe("create");
    expect(audit?.actorUserId).toBe(id);
  });

  it("refuses an extra key, so no one accepts for someone else", async () => {
    const { phone } = await activeClient();
    const token = await signIn(phone, true);
    const refused = await accept(token, {
      privacyVersion: BASELINE.privacy,
      termsVersion: BASELINE.terms,
      userId: randomUUID(),
    });
    expect(refused.status).toBe(400);
  });

  it("asks staff too, and again when the Super Admin moves a version, keeping the history", async () => {
    const admin = await mint("local:admin");
    const adminId = (await request(server()).get("/me").set("authorization", `Bearer ${admin}`))
      .body.data.principal.userId;
    await accept(admin, { privacyVersion: BASELINE.privacy, termsVersion: BASELINE.terms }).expect(
      200,
    );
    expect((await status(admin)).body.data.required).toBe(false);

    await setVersions(admin, { privacy: "2027-01", terms: BASELINE.terms }).expect(200);
    const asked = await status(admin).expect(200);
    expect(asked.body.data).toMatchObject({
      privacyVersion: "2027-01",
      acceptedPrivacyVersion: BASELINE.privacy,
      required: true,
    });
    await accept(admin, { privacyVersion: "2027-01", termsVersion: BASELINE.terms }).expect(200);
    const history = await prisma.legalAcceptance.findMany({
      where: { userId: adminId },
      orderBy: { acceptedAt: "asc" },
    });
    expect(history.map((row) => row.privacyVersion).slice(-2)).toEqual([
      BASELINE.privacy,
      "2027-01",
    ]);
    await setVersions(admin, BASELINE).expect(200);
  });

  it("gives a remembered device the 30-day token and any other 12 hours", async () => {
    // A number may ask for one code every 30 seconds, so each sign-in is a different client.
    const token = async (remember?: boolean) => signIn((await activeClient()).phone, remember);
    expect(lifetime(await token(true))).toBe(30 * 24 * HOUR_S);
    expect(lifetime(await token(false))).toBe(12 * HOUR_S);
    expect(lifetime(await token())).toBe(12 * HOUR_S);
  });
});
