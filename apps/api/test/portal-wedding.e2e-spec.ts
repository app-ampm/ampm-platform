import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-PortalWedding";
const EMAIL_PREFIX = "e2e-portal-wedding";

/**
 * The "Your wedding" step (CP-11, Q2, D-218): the client finds what their enquiry already said, cannot
 * buy a plan until they confirm the details, and the couple then names the account.
 */
describe("Your wedding step (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let planId: string;

  async function removeFixtures(): Promise<void> {
    // A confirmed couple renames the account, so its contact still carries the tag.
    const accounts = await prisma.clientAccount.findMany({
      where: {
        OR: [{ name: { startsWith: TAG } }, { contacts: { some: { name: { startsWith: TAG } } } }],
      },
      select: { id: true, leadId: true },
    });
    const ids = accounts.map((account) => account.id);
    const leadIds = accounts.flatMap((account) => (account.leadId ? [account.leadId] : []));
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.payment.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: ids } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  /** A client whose account came from an enquiry with dates, a place and a contact preference. */
  async function provisionClient(suffix: string): Promise<{ email: string; accountId: string }> {
    const sourceId = (await prisma.leadSource.findFirstOrThrow({ select: { id: true } })).id;
    const lead = await prisma.lead.create({
      data: {
        sourceId,
        name: `${TAG} ${suffix} lead`,
        tentativeDateFrom: new Date("2099-02-12T00:00:00.000Z"),
        tentativeDateTo: new Date("2099-02-14T00:00:00.000Z"),
        contactPreference: "whatsapp",
        destinationText: "Udaipur",
      },
      select: { id: true },
    });
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect", leadId: lead.id },
      select: { id: true },
    });
    const email = `${EMAIL_PREFIX}-${suffix}@example.com`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} ${suffix}`,
        email,
        status: "active",
        identitySubject: `local:${EMAIL_PREFIX}-${suffix}`,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: {
        accountId: account.id,
        name: `${TAG} ${suffix}`,
        relation: "primary",
        userId: user.id,
      },
    });
    return { email, accountId: account.id };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    planId = (await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } })).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });

  async function devLogin(email: string): Promise<string> {
    const res = await http().post("/auth/dev-login").send({ email }).expect(200);
    return res.body.data.accessToken as string;
  }

  const DETAILS = {
    brideName: "Priya",
    groomName: "Arjun",
    preferredLocations: "Udaipur or Jaipur",
    tentativeDateFrom: "2099-02-12",
    tentativeDateTo: "2099-02-15",
    contactPreference: "phone",
  };

  it("fills the step from the enquiry, and sells a plan only once it is confirmed", async () => {
    const client = await provisionClient("couple");
    const token = await devLogin(client.email);

    const before = await http().get("/crm/portal/wedding").set(auth(token)).expect(200);
    expect(before.body.data).toEqual({
      brideName: null,
      groomName: null,
      preferredLocations: "Udaipur",
      tentativeDateFrom: "2099-02-12",
      tentativeDateTo: "2099-02-14",
      contactPreference: "whatsapp",
      confirmedAt: null,
    });

    const buy = () => http().post("/crm/portal/subscriptions").set(auth(token)).send({ planId });
    const refused = await buy().expect(409);
    expect(refused.body.error.message).toBe("Tell us about your wedding before choosing a plan");

    const saved = await http()
      .put("/crm/portal/wedding")
      .set(auth(token))
      .send(DETAILS)
      .expect(200);
    expect(saved.body.data).toMatchObject({ ...DETAILS, confirmedAt: expect.any(String) });
    const account = await prisma.clientAccount.findUniqueOrThrow({
      where: { id: client.accountId },
    });
    expect(account.name).toBe("Priya & Arjun");
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "client_account", entityId: client.accountId },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.afterJson).toMatchObject({ brideName: "Priya", contactPreference: "phone" });

    await buy().expect(201);
  });

  it("refuses a day that has passed, unless it is the one the account already held (D-268)", async () => {
    const client = await provisionClient("passed");
    const token = await devLogin(client.email);
    const send = (body: object) => http().put("/crm/portal/wedding").set(auth(token)).send(body);
    const past = {
      ...DETAILS,
      tentativeDateFrom: "2020-02-12",
      tentativeDateTo: "2020-02-14",
    };
    await send(past).expect(400);
    await prisma.clientAccount.update({
      where: { id: client.accountId },
      data: {
        tentativeDateFrom: new Date(`${past.tentativeDateFrom}T00:00:00.000Z`),
        tentativeDateTo: new Date(`${past.tentativeDateTo}T00:00:00.000Z`),
      },
    });
    await send(past).expect(200);
  });

  it("refuses dates that run backwards, and answers staff as if it did not exist", async () => {
    const client = await provisionClient("backwards");
    const token = await devLogin(client.email);
    const backwards = { ...DETAILS, tentativeDateTo: "2099-02-01" };
    await http().put("/crm/portal/wedding").set(auth(token)).send(backwards).expect(400);
    const staff = await devLogin("sales@example.com");
    await http().get("/crm/portal/wedding").set(auth(staff)).expect(404);
    await http().put("/crm/portal/wedding").set(auth(staff)).send(DETAILS).expect(404);
  });
});
