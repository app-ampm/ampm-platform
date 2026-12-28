import { randomInt } from "node:crypto";

import { SIGN_IN_ERRORS } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

// The prospect signs in with the code shown on screen (D-147): no SMS provider in the test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

/** Every fixture lead and the demo login and account made from it carry this name prefix. */
const TAG = "E2E-Demo";
const EMAIL_PREFIX = "e2e-demo";

/**
 * A lead's demo access end to end (TW-11 "Grant demo", Flow 1, D-205): Sales grants a demo, which opens
 * a demo login and account and moves the lead to `demo_offered`; the prospect signs in with a mobile code
 * as a demo principal; a second grant and a mobile already in use are refused; a principal without
 * `crm.accounts.create` is denied (denial is absence); revoking ends the sessions and refuses sign-in;
 * granting again reopens the same login; Convert ends a revoked demo and invites afresh (a live one
 * carries over, demo-carry-over.e2e-spec.ts, D-208); and demo accounts stay out of the client list.
 */
describe("Lead demo access (e2e)", () => {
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
      where: {
        OR: [
          { userType: "demo", name: { startsWith: TAG } },
          { email: { startsWith: EMAIL_PREFIX } },
        ],
      },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.authToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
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
  const freshIp = () => `10.44.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;

  async function createLead(suffix: string, phone: string | null): Promise<string> {
    // A lead needs a way to reach the prospect: the mobile, or else an email.
    const contact = phone
      ? { phone }
      : { email: `${EMAIL_PREFIX}-${suffix.toLowerCase()}@example.com` };
    const res = await http()
      .post("/crm/leads")
      .set("authorization", await sm())
      .send({ name: `${TAG} ${suffix}`, source: "website", ...contact })
      .expect(201);
    return res.body.data.id as string;
  }

  /** The emails with the link that went out about a lead. */
  const invitations = (leadId: string) =>
    prisma.notification.findMany({
      where: { templateKey: "crm.demo_granted", entityId: leadId },
      select: { channel: true, recipientType: true, status: true },
    });
  const grant = async (leadId: string, body: object = {}) =>
    http()
      .post(`/crm/leads/${leadId}/demo`)
      .set("authorization", await sm())
      .send(body);

  /**
   * Ask for a code and sign in with it, as the AUTH-06 screen does. A second ask for the same mobile
   * within 30 seconds is refused, so a missing code signs in with a wrong one and is refused the same way.
   */
  async function signIn(phone: string) {
    const ip = freshIp();
    const asked = await http().post("/auth/client/code").set("X-Forwarded-For", ip).send({ phone });
    const code = asked.body.data?.screenCode as string | undefined;
    return http()
      .post("/auth/client/sign-in")
      .set("X-Forwarded-For", ip)
      .send({ phone, code: code ?? "000000" });
  }

  it("grants a demo the prospect signs into with a mobile code", async () => {
    const phone = freshPhone();
    const leadId = await createLead("Grant", phone);
    const res = await grant(leadId);
    expect(res.status).toBe(200);
    expect(res.body.data.demo).toMatchObject({ phone, status: "active", lastSignInAt: null });

    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    expect(lead.status).toBe("demo_offered");
    expect(lead.ownerUserId).not.toBeNull();
    const activity = await prisma.leadActivity.findFirst({
      where: { leadId, activityType: "demo" },
    });
    expect(activity?.summary).toContain(phone);

    const signedIn = await signIn(phone);
    expect(signedIn.status).toBe(200);
    const me = await http()
      .get("/me")
      .set("authorization", `Bearer ${signedIn.body.data.accessToken as string}`)
      .expect(200);
    expect(me.body.data.principal.type).toBe("demo");
    expect(me.body.data.isDemo).toBe(true);

    const read = await http()
      .get(`/crm/leads/${leadId}/demo`)
      .set("authorization", await sm());
    expect(read.body.data.demo.lastSignInAt).not.toBeNull();
  });

  it("emails the prospect the link when the lead has an email, and nobody when it has none (D-250)", async () => {
    const silent = await createLead("NoEmail", freshPhone());
    expect((await grant(silent)).status).toBe(200);
    expect(await invitations(silent)).toEqual([]);

    const leadId = await createLead("Invited", freshPhone());
    const email = `${EMAIL_PREFIX}-invited@example.com`;
    await prisma.lead.update({ where: { id: leadId }, data: { email } });
    expect((await grant(leadId)).status).toBe(200);
    expect(await invitations(leadId)).toEqual([
      { channel: "email", recipientType: "external", status: "sent" },
    ]);
    await prisma.notification.deleteMany({ where: { entityId: leadId } });
  });

  it("opens one with the email of a lead that has no mobile, who signs in with it (D-442)", async () => {
    const leadId = await createLead("ByEmail", null);
    const email = `${EMAIL_PREFIX}-byemail@example.com`;
    const demo = { phone: null, email, status: "active", isSelfOpened: false };
    expect((await grant(leadId)).body.data.demo).toMatchObject(demo);
    const asked = await http().post("/auth/client/code").send({ email });
    const { screenCode: code } = asked.body.data;
    const signedIn = await http().post("/auth/client/sign-in").send({ email, code });
    expect(signedIn.status).toBe(200);
    // Somebody else's lead with the same email and no mobile has nothing free to sign in with.
    const other = await createLead("ByEmail", null);
    expect((await grant(other)).status).toBe(409);
    // Beside a mobile of its own, the demo opens without the email.
    const beside = await grant(other, { phone: freshPhone() });
    expect(beside.body.data.demo).toMatchObject({ email: null, status: "active" });
  });

  it("opens one without the lead's own mobile when Sales leaves it out (D-442)", async () => {
    const leadId = await createLead("NoMobile", freshPhone());
    const email = `${EMAIL_PREFIX}-nomobile@example.com`;
    expect((await grant(leadId, { phone: null })).status).toBe(400);
    const opened = await grant(leadId, { phone: null, email });
    expect(opened.body.data.demo).toMatchObject({ phone: null, email, status: "active" });
    // The lead has no email of its own, so the way in goes to the one Sales typed.
    expect(await invitations(leadId)).toHaveLength(1);
    await prisma.notification.deleteMany({ where: { entityId: leadId } });
  });

  it("refuses a second grant, and a mobile another login uses", async () => {
    const phone = freshPhone();
    const leadId = await createLead("Twice", phone);
    await grant(leadId).then((res) => expect(res.status).toBe(200));
    expect((await grant(leadId)).status).toBe(409);

    const other = await createLead("SamePhone", freshPhone());
    expect((await grant(other, { phone })).status).toBe(409);
  });

  it("denies the grant to a principal without crm.accounts.create — denial is absence", async () => {
    const leadId = await createLead("Denied", freshPhone());
    await http()
      .post(`/crm/leads/${leadId}/demo`)
      .set("authorization", `Bearer ${await mint("local:pm")}`)
      .send({})
      .expect(404);
    expect(await prisma.clientAccount.count({ where: { leadId } })).toBe(0);
  });

  it("revokes the demo, ends its session and refuses sign-in; granting again reopens it", async () => {
    const phone = freshPhone();
    const leadId = await createLead("Revoke", phone);
    const first = await grant(leadId);
    const signedIn = await signIn(phone);
    const bearer = `Bearer ${signedIn.body.data.accessToken as string}`;

    const revoked = await http()
      .post(`/crm/leads/${leadId}/demo/revoke`)
      .set("authorization", await sm())
      .expect(200);
    expect(revoked.body.data.demo.status).toBe("revoked");
    await http().get("/me").set("authorization", bearer).expect(401);
    const refused = await signIn(phone);
    expect(refused.body.error.message).toBe(SIGN_IN_ERRORS.invalidClientCode);

    const newPhone = freshPhone();
    const again = await grant(leadId, { phone: newPhone });
    expect(again.body.data.demo).toMatchObject({
      userId: first.body.data.demo.userId,
      phone: newPhone,
      status: "active",
    });
    expect((await signIn(newPhone)).status).toBe(200);
  });

  it("ends a revoked demo when the lead converts, and keeps demo accounts out of the client list", async () => {
    const phone = freshPhone();
    const leadId = await createLead("Convert", phone);
    const demo = (await grant(leadId)).body.data.demo as { accountId: string; userId: string };

    const accounts = await http()
      .get("/crm/accounts?limit=100")
      .set("authorization", await sm())
      .expect(200);
    const listed = (accounts.body.data.items as { id: string }[]).map((item) => item.id);
    expect(listed).not.toContain(demo.accountId);

    await http()
      .post(`/crm/leads/${leadId}/demo/revoke`)
      .set("authorization", await sm())
      .expect(200);
    const converted = await http()
      .post(`/crm/leads/${leadId}/convert`)
      .set("authorization", await sm())
      .send({ primaryContact: { email: `${EMAIL_PREFIX}-convert@example.com` } })
      .expect(201);
    expect(converted.body.data.demoCarriedOver).toBe(false);
    expect(converted.body.data.account.id).not.toBe(demo.accountId);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: demo.userId } });
    expect(user.status).toBe("disabled");
    const account = await prisma.clientAccount.findUniqueOrThrow({ where: { id: demo.accountId } });
    expect(account).toMatchObject({ status: "closed", leadId: null });
    const read = await http()
      .get(`/crm/leads/${leadId}/demo`)
      .set("authorization", await sm());
    expect(read.body.data.demo).toBeNull();
  });
});
