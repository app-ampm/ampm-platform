import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { SubscriptionsRepository } from "../src/modules/crm/subscriptions/subscriptions.repository.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Notices";
const PREFIX = "e2e-notices";

/**
 * Flow 2's staff-driven notices over HTTP (user-flows.md, D-203): assigning an enquiry tells its new
 * owner, and sending an agreement tells each client login on the account; and who Flow 12's expiry
 * notices reach as an account's Sales. Records are written straight
 * to the database; the moves go through the API as the Super Admin.
 */
describe("Flow 2 notices (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  const ids = { account: "", enquiry: "", agreement: "", owner: "", client: "" };

  const http = () => request(app.getHttpServer());
  const sa = async () => `Bearer ${await mint("local:admin")}`;
  const notices = (recipientId: string, templateKey: string, entityId: string) =>
    prisma.notification.count({ where: { recipientId, templateKey, entityId } });

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountId = { in: accounts.map((a) => a.id) };
    const users = await prisma.user.findMany({
      where: { email: { startsWith: PREFIX } },
      select: { id: true },
    });
    const userId = { in: users.map((u) => u.id) };
    await prisma.notification.deleteMany({ where: { recipientId: userId } });
    await prisma.serviceAgreement.deleteMany({ where: { accountId } });
    await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
    await prisma.accountContact.deleteMany({ where: { accountId } });
    await prisma.clientAccount.deleteMany({ where: { id: accountId } });
    await prisma.lead.deleteMany({ where: { name: { startsWith: TAG } } });
    await prisma.session.deleteMany({ where: { userId } });
    await prisma.userRole.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seedPeople(): Promise<void> {
    const htRole = await prisma.role.findFirstOrThrow({ where: { roleKey: "hotel_team" } });
    ids.owner = (
      await prisma.user.create({
        data: {
          userType: "staff",
          name: `${TAG} hotel team`,
          email: `${PREFIX}-ht@example.com`,
          status: "active",
          identitySubject: `local:${PREFIX}-ht`,
          roles: { create: { roleId: htRole.id } },
        },
      })
    ).id;
    ids.client = (
      await prisma.user.create({
        data: {
          userType: "client",
          name: `${TAG} client`,
          email: `${PREFIX}-client@example.com`,
          status: "active",
          identitySubject: `local:${PREFIX}-client`,
        },
      })
    ).id;
    ids.account = (
      await prisma.clientAccount.create({ data: { name: `${TAG} account`, status: "active" } })
    ).id;
    await prisma.accountContact.create({
      data: {
        accountId: ids.account,
        name: `${TAG} client`,
        relation: "bride",
        userId: ids.client,
      },
    });
  }

  async function seedRecords(): Promise<void> {
    const destination = await prisma.destination.create({
      data: {
        name: `${TAG} Udaipur`,
        slug: `${PREFIX}-udaipur`,
        country: "India",
        status: "active",
      },
    });
    const hotel = await prisma.hotel.create({
      data: {
        destinationId: destination.id,
        name: `${TAG} Lake Palace`,
        slug: `${PREFIX}-lake-palace`,
        descriptionClient: "A synthetic test hotel.",
        status: "active",
      },
    });
    const enquiry = await prisma.hotelEnquiry.create({
      data: {
        accountId: ids.account,
        hotelId: hotel.id,
        requestedByUserId: ids.client,
        status: "submitted",
        dateFrom: new Date("2027-04-10"),
        dateTo: new Date("2027-04-12"),
        guestEstimate: 150,
        submittedAt: new Date(),
      },
    });
    ids.enquiry = enquiry.id;
    const serviceType = await prisma.serviceType.findUniqueOrThrow({
      where: { serviceKey: "negotiation" },
    });
    const agreement = await prisma.serviceAgreement.create({
      data: {
        accountId: ids.account,
        serviceTypeId: serviceType.id,
        scopeText: "Negotiate the room block.",
        feeAmount: "25000.00",
        feeStructure: "fixed",
      },
    });
    ids.agreement = agreement.id;
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await seedPeople();
    await seedRecords();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("tells the Hotel team member an enquiry was assigned to", async () => {
    const res = await http()
      .patch(`/consultancy-admin/enquiries/${ids.enquiry}`)
      .set("Authorization", await sa())
      .send({ assignedUserId: ids.owner });
    expect(res.status).toBe(200);
    expect(await notices(ids.owner, "enquiry.assigned", ids.enquiry)).toBe(2); // in the app and by email (D-253)
  });

  it("tells the client an agreement is waiting for them once it is sent", async () => {
    const res = await http()
      .patch(`/crm/service-agreements/${ids.agreement}/status`)
      .set("Authorization", await sa())
      .send({ status: "sent" });
    expect(res.status).toBe(200);
    // In the app, and by email beside it (D-250).
    expect(await notices(ids.client, "agreement.sent", ids.agreement)).toBe(2);
  });

  it("tells the enquiry's owner and Sales once the client accepts the agreement", async () => {
    await prisma.serviceAgreement.update({
      where: { id: ids.agreement },
      data: { status: "sent", hotelEnquiryId: ids.enquiry },
    });
    const salesRole = await prisma.role.findFirstOrThrow({ where: { roleKey: "sales" } });
    const seller = await prisma.user.create({
      data: {
        userType: "staff",
        name: `${TAG} seller`,
        email: `${PREFIX}-seller@example.com`,
        status: "active",
        identitySubject: `local:${PREFIX}-seller`,
        roles: { create: { roleId: salesRole.id } },
      },
    });
    const res = await http()
      .post(`/crm/portal/service-agreements/${ids.agreement}/accept`)
      .set("Authorization", `Bearer ${await mint(`local:${PREFIX}-client`)}`)
      .send({ termsAccepted: true });
    expect(res.status).toBeLessThan(300);
    // In the app and by email, and about the client's account, where the agreement is activated.
    expect(await notices(ids.owner, "agreement.accepted", ids.account)).toBe(2);
    expect(await notices(seller.id, "agreement.accepted", ids.account)).toBe(2);
  });

  it("finds an account's Sales: the converting lead's owner, otherwise every active Sales user", async () => {
    const salesRole = await prisma.role.findFirstOrThrow({ where: { roleKey: "sales" } });
    const seller = await prisma.user.create({
      data: {
        userType: "staff",
        name: `${TAG} sales`,
        email: `${PREFIX}-sales@example.com`,
        status: "active",
        identitySubject: `local:${PREFIX}-sales`,
        roles: { create: { roleId: salesRole.id } },
      },
    });
    const source = await prisma.leadSource.findFirstOrThrow({ select: { id: true } });
    const lead = await prisma.lead.create({
      data: { sourceId: source.id, name: `${TAG} lead`, ownerUserId: seller.id },
    });
    const converted = await prisma.clientAccount.create({
      data: { name: `${TAG} converted`, status: "active", leadId: lead.id },
    });
    const repository = app.get(SubscriptionsRepository);
    expect(await repository.accountSalesUserIds(converted.id)).toEqual([seller.id]);
    const everyone = await repository.accountSalesUserIds(ids.account);
    expect(everyone).toContain(seller.id);
    expect(everyone).not.toContain(ids.owner);
  });
});
