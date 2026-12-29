import { randomInt } from "node:crypto";

import { botCheckChallenge, type BotCheckChallengeRequest } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { solve } from "../src/common/bot-check/testing/solve.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-OwnCheck";

/** A network of its own, so no run or test shares another's rate-limit bucket. */
const freshIp = () => `10.${randomInt(100, 250)}.${randomInt(0, 250)}.${randomInt(1, 250)}`;

/**
 * AMPM's own check (D-334): a visitor Cloudflare's check fails asks for a puzzle, solves it and sends the
 * enquiry with the answer. The answer is good once, and only for the form it was asked for.
 */
describe("AMPM's own check on the public forms (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    const leads = await prisma.lead.findMany({ where: { name: { startsWith: TAG } } });
    const ids = leads.map((lead) => lead.id);
    await prisma.notification.deleteMany({ where: { entityType: "lead", entityId: { in: ids } } });
    await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { duplicateOfLeadId: null } });
    await prisma.lead.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    // Each request names its network, as the proxy does in production.
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const post = (path: string, body: object, ip = freshIp()) =>
    request(app.getHttpServer()).post(path).set("X-Forwarded-For", ip).send(body);
  const challenge = (body: BotCheckChallengeRequest = {}, ip?: string) =>
    post("/bot-check/challenge", body, ip);
  const answerTo = async (body?: BotCheckChallengeRequest) =>
    solve(botCheckChallenge.parse((await challenge(body).expect(200)).body.data));
  const enquire = (name: string, botToken: string) =>
    post("/crm/enquiries", {
      name: `${TAG} ${name}`,
      email: `own-bot-check-${randomInt(10_000_000, 99_999_999)}@example.com`,
      requestedDemo: true,
      consentMarketing: false,
      botToken,
    });

  it("lets a demo request through with a solved puzzle, once", async () => {
    const botToken = await answerTo({ reason: "300010" });
    await enquire("Priya", botToken).expect(201);
    expect(await prisma.lead.count({ where: { name: `${TAG} Priya` } })).toBe(1);

    const again = await enquire("Again", botToken).expect(400);
    expect(again.body.error.details).toEqual([expect.objectContaining({ path: "botToken" })]);
    expect(await prisma.lead.count({ where: { name: `${TAG} Again` } })).toBe(0);
  });

  it("refuses a forged answer, and one asked for by another form", async () => {
    await enquire("Forged", "ampm.forged.signature.1").expect(400);
    await enquire("Elsewhere", await answerTo({ action: "hf_code" })).expect(400);
  });

  it("refuses a malformed request, and one network's flood", async () => {
    await post("/bot-check/challenge", { action: "a b" }).expect(400);
    const ip = freshIp();
    for (let ask = 0; ask < 20; ask += 1) await challenge({}, ip).expect(200);
    await challenge({}, ip).expect(429);
  });
});
