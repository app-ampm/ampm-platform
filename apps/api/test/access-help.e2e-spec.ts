import { randomInt } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-AccessHelp";
const BOT = { botToken: "dev-bot-check" };
const PATH = "/crm/access-help";

/** A network of its own, so no run or test shares another's rate-limit bucket. */
const freshIp = () => `10.${randomInt(100, 250)}.${randomInt(0, 250)}.${randomInt(1, 250)}`;

/**
 * AUTH-04 access help (W6 slice 6a, D-230). Someone who cannot sign in asks AMPM for help: a lead under
 * the access_help source with the message as its requirements, Sales told, the same receipt whoever
 * asks (an existing login's email included), no account made. Bot-checked and rate-limited; the lead
 * funnel leaves the source out, and the website enquiry cannot borrow it as a campaign key.
 */
describe("Access help from the sign-in screens (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;

  async function removeFixtures(): Promise<void> {
    const leads = await prisma.lead.findMany({ where: { name: { startsWith: TAG } } });
    const ids = leads.map((lead) => lead.id);
    await prisma.notification.deleteMany({ where: { entityType: "lead", entityId: { in: ids } } });
    await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { duplicateOfLeadId: null } });
    await prisma.lead.deleteMany({ where: { id: { in: ids } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    // Each request names its network, as Caddy does in production, so the limit is tested per network.
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const ask = (body: Record<string, unknown>, ip = freshIp()) =>
    http().post(PATH).set("X-Forwarded-For", ip).send(body);

  it("files a lead for Sales under Access help and answers the same whoever asks", async () => {
    const name = `${TAG} Priya`;
    const answer = await ask({
      ...BOT,
      name,
      email: "Access.Help@Example.com",
      message: "Locked out",
    });
    expect(answer.status).toBe(201);
    expect(answer.body.data).toEqual({ received: true });
    const lead = await prisma.lead.findFirstOrThrow({ where: { name }, include: { source: true } });
    expect(lead).toMatchObject({
      email: "access.help@example.com",
      requirements: "Locked out",
      status: "new",
      ownerUserId: null,
      contactPreference: "email",
    });
    expect(lead.source.sourceKey).toBe("access_help");
    const sales = await prisma.user.findFirstOrThrow({ where: { email: "sales@example.com" } });
    const notice = await prisma.notification.findFirst({
      where: { recipientId: sales.id, templateKey: "crm.access_help_received", entityId: lead.id },
    });
    expect(notice).not.toBeNull();

    // An email that signs in already gets the same receipt, and no account is touched or made.
    const client = await prisma.user.findFirstOrThrow({
      where: { identitySubject: "local:client" },
    });
    const users = await prisma.user.count();
    const same = await ask({ ...BOT, name: `${TAG} Known`, email: client.email, message: "Help" });
    expect(same.status).toBe(201);
    expect(same.body).toEqual(answer.body);
    expect(await prisma.user.count()).toBe(users);
  });

  it("refuses a request without the bot check, and one that is not the form", async () => {
    const body = { name: `${TAG} Bot`, email: "bot@example.com", message: "Hi" };
    const refused = await ask(body);
    expect(refused.status).toBe(400);
    expect(refused.body.error.details[0].path).toBe("botToken");
    expect((await ask({ ...BOT, ...body, source: "website" })).status).toBe(400);
    expect((await ask({ ...BOT, ...body, message: " " })).status).toBe(400);
    expect(await prisma.lead.count({ where: { name: body.name } })).toBe(0);
  });

  it("keeps access help out of the funnel and out of the website's campaign keys", async () => {
    const name = `${TAG} Website`;
    await http()
      .post("/crm/enquiries")
      .set("X-Forwarded-For", freshIp())
      .send({ ...BOT, name, email: "site@example.com", source: "access_help" })
      .expect(201);
    const lead = await prisma.lead.findFirstOrThrow({ where: { name }, include: { source: true } });
    expect(lead.source.sourceKey).toBe("website");
    const funnel = await http()
      .get("/crm/reports/lead-funnel")
      .set("Authorization", `Bearer ${await mint("local:sm")}`)
      .expect(200);
    const keys = funnel.body.data.bySource.map((row: { sourceKey: string }) => row.sourceKey);
    expect(keys).not.toContain("access_help");
  });

  it("limits a network to five requests in ten minutes", async () => {
    const ip = freshIp();
    for (let sent = 0; sent < 5; sent += 1) {
      const body = {
        ...BOT,
        name: `${TAG} Burst ${sent}`,
        email: "burst@example.com",
        message: "Hi",
      };
      expect((await ask(body, ip)).status).toBe(201);
    }
    const over = await ask(
      { ...BOT, name: `${TAG} Burst 6`, email: "burst@example.com", message: "Hi" },
      ip,
    );
    expect(over.status).toBe(429);
    expect(over.headers["retry-after"]).toBeDefined();
  });
});
