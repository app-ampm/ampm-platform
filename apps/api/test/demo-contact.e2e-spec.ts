import { randomInt } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

// The prospect signs in with the code shown on screen (D-147): no SMS provider in the test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

/** Every fixture lead, and the demo login and account made from it, carry this name prefix. */
const TAG = "E2E-Talk";

/**
 * "Talk to AMPM" from the demo end to end (DM-01, Flow 1, D-206): a demo prospect's call request and
 * question land on their lead's timeline, move a `demo_offered` lead to `demo_accessed`, and tell the
 * lead's owner in-app and by email; a question needs its text; no other principal reaches the route
 * (denial is absence); a revoked demo cannot ask.
 */
describe("Talk to AMPM from the demo (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let ipSeq = 0;

  async function removeFixtures(): Promise<void> {
    const leads = await prisma.lead.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const leadIds = leads.map((lead) => lead.id);
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const users = await prisma.user.findMany({
      where: { userType: "demo", name: { startsWith: TAG } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.notification.deleteMany({
      where: { entityType: "lead", entityId: { in: leadIds } },
    });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.authToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.leadActivity.deleteMany({ where: { leadId: { in: leadIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const sm = async () => `Bearer ${await mint("local:sm")}`;
  const freshPhone = () => `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
  const freshIp = () => `10.45.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;

  /** A lead with a granted demo, and the prospect signed in to it; answers the lead and the bearer. */
  async function demoProspect(suffix: string): Promise<{ leadId: string; bearer: string }> {
    const phone = freshPhone();
    const lead = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name: `${TAG} ${suffix}`, source: "website", phone })
      .expect(201);
    const leadId = lead.body.data.id as string;
    await http()
      .post(`/crm/leads/${leadId}/demo`)
      .set("authorization", await sm())
      .send({});
    const ip = freshIp();
    const asked = await http().post("/auth/client/code").set("X-Forwarded-For", ip).send({ phone });
    const signedIn = await http()
      .post("/auth/client/sign-in")
      .set("X-Forwarded-For", ip)
      .send({ phone, code: asked.body.data.screenCode as string })
      .expect(200);
    return { leadId, bearer: `Bearer ${signedIn.body.data.accessToken as string}` };
  }

  const contact = (bearer: string, body: object) =>
    http().post("/crm/demo/contact").set("authorization", bearer).send(body);

  it("puts a call request on the lead, marks the demo accessed and tells the owner", async () => {
    const { leadId, bearer } = await demoProspect("Call");
    const res = await contact(bearer, {
      kind: "call",
      preferredTime: "Weekday evenings",
      message: "We are deciding between Udaipur and Goa.",
    });
    expect(res.status).toBe(201);
    expect(res.body.data.sentAt).toEqual(expect.any(String));

    const activity = await prisma.leadActivity.findFirstOrThrow({
      where: { leadId, activityType: "call_request" },
    });
    expect(activity.summary).toContain("Weekday evenings");
    expect(activity.summary).toContain("Udaipur and Goa");
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    expect(lead.status).toBe("demo_accessed");
    const notices = await prisma.notification.findMany({
      where: { entityType: "lead", entityId: leadId, templateKey: "crm.demo_contact" },
      select: { channel: true, recipientId: true },
    });
    expect(notices.map((notice) => notice.channel).sort()).toEqual(["email", "in_app"]);
    expect(notices.every((notice) => notice.recipientId === lead.ownerUserId)).toBe(true);
  });

  it("puts a question on the lead, and refuses a question with no text", async () => {
    const { leadId, bearer } = await demoProspect("Question");
    expect((await contact(bearer, { kind: "question", message: "  " })).status).toBe(400);
    const res = await contact(bearer, { kind: "question", message: "Is the lake view extra?" });
    expect(res.status).toBe(201);
    const activity = await prisma.leadActivity.findFirstOrThrow({
      where: { leadId, activityType: "demo", summary: { contains: "lake view" } },
    });
    expect(activity.summary).toContain("Asked from the demo");
  });

  it("is not there for staff, and not for a prospect whose demo was revoked", async () => {
    await contact(await sm(), { kind: "call" }).expect(404);
    const { leadId, bearer } = await demoProspect("Revoked");
    await http()
      .post(`/crm/leads/${leadId}/demo/revoke`)
      .set("authorization", await sm())
      .expect(200);
    // The revoke ended the session: the old token is refused before the route is reached.
    expect((await contact(bearer, { kind: "call" })).status).toBe(401);
  });
});
