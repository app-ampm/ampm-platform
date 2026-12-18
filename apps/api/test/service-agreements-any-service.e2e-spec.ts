import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-AnyService";
const PREFIX = "e2e-anyservice";

/**
 * TW-15 for every service type (W7 slice 7e-2, D-240): Sales drafts an agreement for a service that is
 * not hotel assistance straight from the client's account, with no enquiry; it may not point at an
 * enquiry; once sent, the client finds it among their own agreements (the plan page lists them all),
 * accepts it, and Sales activates it. A draft never reaches the client.
 */
describe("Agreements for any service, from the account (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let designTypeId: string;
  let client: { subject: string; accountId: string };

  const http = () => request(app.getHttpServer());
  const sm = async () => `Bearer ${await mint("local:sm")}`;
  const asClient = async () => `Bearer ${await mint(client.subject)}`;

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((row) => row.id);
    await prisma.serviceAgreement.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    const users = await prisma.user.findMany({
      where: { email: { startsWith: PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((row) => row.id);
    await prisma.notification.deleteMany({ where: { recipientId: { in: userIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(): Promise<{ subject: string; accountId: string }> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} couple`, status: "prospect", weddingDetailsAt: new Date() },
      select: { id: true },
    });
    const subject = `local:${PREFIX}-couple`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} couple`,
        email: `${PREFIX}-couple@example.com`,
        status: "active",
        identitySubject: subject,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `${TAG} couple`, relation: "primary", userId: user.id },
    });
    return { subject, accountId: account.id };
  }

  function draftBody(extra: Record<string, unknown> = {}) {
    return {
      accountId: client.accountId,
      serviceTypeId: designTypeId,
      hotelEnquiryId: null,
      scopeText: "Décor concept, mood boards and two revisions.",
      fee: { minor: 15000000, currency: "INR" },
      feeStructure: "milestones",
      termsVersion: null,
      ...extra,
    };
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    designTypeId = (await prisma.serviceType.findUniqueOrThrow({ where: { serviceKey: "design" } }))
      .id;
    client = await provision();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("refuses a design agreement that points at an enquiry", async () => {
    const refused = await http()
      .post("/crm/service-agreements")
      .set("authorization", await sm())
      .send(draftBody({ hotelEnquiryId: "0193a8b0-0000-7000-8000-00000000beef" }));
    expect(refused.status).toBe(400);
  });

  it("drafts, sends, and the client accepts it from their own list", async () => {
    const created = await http()
      .post("/crm/service-agreements")
      .set("authorization", await sm())
      .send(draftBody())
      .expect(201);
    const id = created.body.data.id as string;
    expect(created.body.data).toMatchObject({ category: "design", hotelEnquiryId: null });

    const before = await http()
      .get("/crm/portal/service-agreements")
      .set("authorization", await asClient())
      .expect(200);
    expect(before.body.data.items).toEqual([]);

    await http()
      .patch(`/crm/service-agreements/${id}/status`)
      .set("authorization", await sm())
      .send({ status: "sent" })
      .expect(200);
    const own = await http()
      .get("/crm/portal/service-agreements")
      .set("authorization", await asClient())
      .expect(200);
    expect(own.body.data.items).toMatchObject([
      { id, serviceKey: "design", status: "sent", hotelEnquiryId: null },
    ]);

    await http()
      .post(`/crm/portal/service-agreements/${id}/accept`)
      .set("authorization", await asClient())
      .send({ termsAccepted: true })
      .expect(200);
    const active = await http()
      .patch(`/crm/service-agreements/${id}/status`)
      .set("authorization", await sm())
      .send({ status: "active" })
      .expect(200);
    expect(active.body.data.status).toBe("active");

    const listed = await http()
      .get("/crm/service-agreements")
      .query({ accountId: client.accountId })
      .set("authorization", await sm())
      .expect(200);
    expect(listed.body.data.items.map((row: { id: string }) => row.id)).toEqual([id]);
  });
});
