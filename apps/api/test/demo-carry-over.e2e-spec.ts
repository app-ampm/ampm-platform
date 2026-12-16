import { randomInt } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

// The prospect signs in with the code shown on screen (D-147): no SMS provider in the test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

/** Every fixture lead, and the demo login and account made from it, carry this name prefix. */
const TAG = "E2E-Carry";
const EMAIL_PREFIX = "e2e-carry";

/**
 * Demo to client end to end (Flow 1, W1 slice 1d, D-208): converting a lead with a live demo turns the
 * demo login into the client login and the demo account into the client account. The prospect stays
 * signed in, now as a client, with no invitation; the hotel they saved and the question they asked stay
 * with them; the account joins the client list. An email another login holds refuses the convert and
 * leaves the demo as it was.
 */
describe("Demo carries over to the client (e2e)", () => {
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
      where: { OR: [{ name: { startsWith: TAG } }, { leadId: { in: leadIds } }] },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const users = await prisma.user.findMany({
      where: { OR: [{ name: { startsWith: TAG } }, { email: { startsWith: EMAIL_PREFIX } }] },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.notification.deleteMany({
      where: {
        OR: [{ entityType: "lead", entityId: { in: leadIds } }, { recipientId: { in: userIds } }],
      },
    });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.authToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.savedHotel.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.lead.updateMany({
      where: { id: { in: leadIds } },
      data: { convertedAccountId: null },
    });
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
  const freshIp = () => `10.46.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;

  interface Prospect {
    readonly leadId: string;
    readonly accountId: string;
    readonly userId: string;
    readonly bearer: string;
  }

  /** A lead with a granted demo, and the prospect signed in to it. */
  async function demoProspect(suffix: string): Promise<Prospect> {
    const phone = freshPhone();
    const lead = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name: `${TAG} ${suffix}`, source: "website", phone })
      .expect(201);
    const leadId = lead.body.data.id as string;
    const granted = await http()
      .post(`/crm/leads/${leadId}/demo`)
      .set("authorization", await sm())
      .send({})
      .expect(200);
    const ip = freshIp();
    const asked = await http().post("/auth/client/code").set("X-Forwarded-For", ip).send({ phone });
    const signedIn = await http()
      .post("/auth/client/sign-in")
      .set("X-Forwarded-For", ip)
      .send({ phone, code: asked.body.data.screenCode as string })
      .expect(200);
    const demo = granted.body.data.demo as { accountId: string; userId: string };
    return {
      leadId,
      accountId: demo.accountId,
      userId: demo.userId,
      bearer: `Bearer ${signedIn.body.data.accessToken as string}`,
    };
  }

  const convert = async (leadId: string, email: string) =>
    http()
      .post(`/crm/leads/${leadId}/convert`)
      .set("authorization", await sm())
      .send({ primaryContact: { email, relation: "bride" } });

  it("turns the demo into the client: same login, same account, no invitation", async () => {
    const prospect = await demoProspect("Saved");
    const hotel = await prisma.hotel.findFirstOrThrow({
      where: { demoVisible: true, deletedAt: null, status: "active" },
      select: { id: true },
    });
    await http().post(`/hotels/${hotel.id}/save`).set("authorization", prospect.bearer).expect(201);
    await http()
      .post("/crm/demo/contact")
      .set("authorization", prospect.bearer)
      .send({ kind: "question", message: "Can we see the lawns at sunset?" })
      .expect(201);

    const email = `${EMAIL_PREFIX}-saved@example.com`;
    const res = await convert(prospect.leadId, email);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      account: { id: prospect.accountId, isDemo: false, status: "prospect" },
      primaryContact: { userId: prospect.userId, email, relation: "bride" },
      inviteQueued: false,
      demoCarriedOver: true,
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: prospect.userId } });
    expect(user).toMatchObject({ userType: "client", email, status: "active" });
    const invites = { userId: prospect.userId, purpose: "invite" as const };
    expect(await prisma.authToken.count({ where: invites })).toBe(0);

    // Still signed in, now as a client.
    const me = await http().get("/me").set("authorization", prospect.bearer).expect(200);
    expect(me.body.data.principal.type).toBe("client");
    expect(me.body.data.isDemo).toBe(false);

    const saved = await prisma.savedHotel.findMany({
      where: { accountId: prospect.accountId, deletedAt: null },
      select: { hotelId: true },
    });
    expect(saved).toEqual([{ hotelId: hotel.id }]);

    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: prospect.leadId } });
    expect(lead).toMatchObject({ status: "converted", convertedAccountId: prospect.accountId });
    const summaries = (
      await prisma.leadActivity.findMany({
        where: { leadId: prospect.leadId },
        select: { summary: true },
      })
    ).map((activity) => activity.summary);
    expect(summaries).toContain("Asked from the demo:\nCan we see the lawns at sunset?");
    expect(summaries).toContain("Demo carried over to the client account");

    const audits = await prisma.auditEvent.findMany({
      where: { entityId: { in: [prospect.accountId, prospect.userId] }, action: "update" },
      select: { entityType: true, afterJson: true },
    });
    expect(audits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "client_account",
          afterJson: expect.objectContaining({ isDemo: false }),
        }),
        expect.objectContaining({
          entityType: "user",
          afterJson: expect.objectContaining({ userType: "client" }),
        }),
      ]),
    );

    const accounts = await http()
      .get(`/crm/accounts?limit=100&q=${encodeURIComponent(TAG)}`)
      .set("authorization", await sm())
      .expect(200);
    const listed = (accounts.body.data.items as { id: string }[]).map((item) => item.id);
    expect(listed).toContain(prospect.accountId);
  });

  it("refuses an email another login holds and leaves the demo as it was", async () => {
    const holder = await demoProspect("Holder");
    const heldEmail = `${EMAIL_PREFIX}-held@example.com`;
    await convert(holder.leadId, heldEmail).then((res) => expect(res.status).toBe(201));

    const prospect = await demoProspect("Clash");
    const res = await convert(prospect.leadId, heldEmail);
    expect(res.status).toBe(409);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: prospect.userId } });
    expect(user.userType).toBe("demo");
    const account = await prisma.clientAccount.findUniqueOrThrow({
      where: { id: prospect.accountId },
    });
    expect(account).toMatchObject({ isDemo: true, leadId: prospect.leadId });
    const me = await http().get("/me").set("authorization", prospect.bearer).expect(200);
    expect(me.body.data.principal.type).toBe("demo");
  });
});
