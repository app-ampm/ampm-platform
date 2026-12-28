import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-StaffEnquiry";
const PREFIX = "e2e-staffenquiry";
const DAY_MS = 24 * 60 * 60 * 1000;
const ENQUIRY = { dateFrom: "2099-11-20", dateTo: "2099-11-22", guestEstimate: 250 };

/**
 * W5 slice 5e (D-229). Staff open a hotel enquiry for a client from the client hub: §7 `draft →
 * submitted` on the client's behalf is Sales' (SM) or the Hotel team's (HT), so the Super Admin and a
 * Project Manager are refused though §5.4 lets them create; the enquiry is the client's, submitted, its
 * event naming the member of staff, audited, and the client told. The client's own withdrawal runs
 * under §7 and leaves an audit row.
 */
describe("Staff open an enquiry for a client; the client withdraws it (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let hotelId = "";
  const clients: Record<"a" | "b", { accountId: string; subject: string; userId: string }> = {
    a: { accountId: "", subject: "", userId: "" },
    b: { accountId: "", subject: "", userId: "" },
  };

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({ where: { name: { startsWith: TAG } } });
    const accountIds = accounts.map((account) => account.id);
    const enquiries = await prisma.hotelEnquiry.findMany({
      where: { accountId: { in: accountIds } },
    });
    const enquiryIds = enquiries.map((row) => row.id);
    await prisma.notification.deleteMany({
      where: { entityType: "hotel_enquiry", entityId: { in: enquiryIds } },
    });
    await removeAuditEvents(prisma, {
      where: { entityType: "hotel_enquiry", entityId: { in: enquiryIds } },
    });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiryId: { in: enquiryIds } } });
    await prisma.hotelEnquiry.deleteMany({ where: { id: { in: enquiryIds } } });
    await prisma.subscription.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    const users = await prisma.user.findMany({ where: { email: { startsWith: PREFIX } } });
    const userIds = users.map((user) => user.id);
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  /** A client account and its login; with `subscribed`, a live subscription opens hotel assistance. */
  async function provision(key: "a" | "b", subscribed: boolean): Promise<void> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${key}`, status: "active" },
    });
    const subject = `local:${PREFIX}-${key}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `${TAG} client ${key}`,
        email: `${PREFIX}-${key}@example.com`,
        status: "active",
        identitySubject: subject,
      },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `Client ${key}`, relation: "bride", userId: user.id },
    });
    if (subscribed) {
      const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
      await prisma.subscription.create({
        data: {
          accountId: account.id,
          planId: plan.id,
          status: "active",
          startsAt: new Date(Date.now() - DAY_MS),
          endsAt: new Date(Date.now() + 30 * DAY_MS),
        },
      });
    }
    clients[key] = { accountId: account.id, subject, userId: user.id };
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    const destination = await prisma.destination.create({
      data: { name: `${TAG} Goa`, slug: `${PREFIX}-goa`, country: "India", status: "active" },
    });
    const hotel = await prisma.hotel.create({
      data: {
        destinationId: destination.id,
        name: `${TAG} Palm Shore`,
        slug: `${PREFIX}-palm-shore`,
        status: "active",
      },
    });
    hotelId = hotel.id;
    await provision("a", true);
    await provision("b", false);
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;
  async function open(subject: string, body: Record<string, unknown>, status: number) {
    const auth = await as(subject);
    return http()
      .post("/consultancy-admin/enquiries")
      .set("Authorization", auth)
      .send(body)
      .expect(status);
  }
  const forA = () => ({
    accountId: clients.a.accountId,
    requesterId: clients.a.userId,
    hotelId,
    ...ENQUIRY,
  });

  it("Sales opens the client's enquiry: submitted, theirs, audited and told; again joins it", async () => {
    const created = (await open("local:sm", forA(), 201)).body.data;
    expect(created.existing).toBe(false);
    const row = await prisma.hotelEnquiry.findUniqueOrThrow({ where: { id: created.enquiryId } });
    expect(row).toMatchObject({
      accountId: clients.a.accountId,
      requestedByUserId: clients.a.userId,
      status: "submitted",
    });
    const event = await prisma.hotelEnquiryEvent.findFirstOrThrow({
      where: { enquiryId: row.id, eventType: "submitted" },
    });
    const sm = await prisma.user.findFirstOrThrow({ where: { identitySubject: "local:sm" } });
    expect(event).toMatchObject({ userId: sm.id, summary: "Opened by AMPM for the client" });
    const audit = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "hotel_enquiry", entityId: row.id, action: "create" },
    });
    expect(audit.actorUserId).toBe(sm.id);
    expect(audit.afterJson).toMatchObject({ requesterId: clients.a.userId, status: "submitted" });
    const notice = await prisma.notification.findFirstOrThrow({
      where: { entityId: row.id, templateKey: "enquiry.opened_for_you" },
    });
    expect(notice.recipientId).toBe(clients.a.userId);
    const own = await http()
      .get(`/consultancy/enquiries/${row.id}`)
      .set("Authorization", await as(clients.a.subject))
      .expect(200);
    expect(own.body.data.status).toBe("submitted");

    const again = (await open("local:ht", forA(), 201)).body.data;
    expect(again).toEqual({ enquiryId: row.id, existing: true });
    expect(
      await prisma.auditEvent.count({
        where: { entityType: "hotel_enquiry", entityId: row.id, action: "create" },
      }),
    ).toBe(1);
  });

  it("refuses the Super Admin (§7), a PM, a reader, the client, a client who cannot ask and a past stay", async () => {
    // §7: the Super Admin may create (§5.4) but not submit for the client.
    await open("local:admin", forA(), 403);
    // A PM's create grant reaches their weddings only; an account route is absence to it.
    await open("local:pm", forA(), 404);
    await open("local:fa", forA(), 403);
    await open(clients.a.subject, forA(), 404);
    const lapsed = { ...forA(), accountId: clients.b.accountId, requesterId: clients.b.userId };
    const refused = await open("local:sm", lapsed, 400);
    expect(refused.body.error.details[0].path).toBe("requesterId");
    const stranger = { ...forA(), requesterId: clients.b.userId };
    await open("local:sm", stranger, 400);
    const gone = { ...forA(), dateFrom: "2020-11-20", dateTo: "2020-11-22" };
    const past = await open("local:sm", gone, 400);
    expect(past.body.error.details[0].path).toBe("dateFrom");
  });

  it("the client withdraws it under §7, audited; a second withdraw is a conflict", async () => {
    const row = await prisma.hotelEnquiry.findFirstOrThrow({
      where: { accountId: clients.a.accountId, status: "submitted" },
    });
    const auth = await as(clients.a.subject);
    const withdrawn = await http()
      .post(`/consultancy/enquiries/${row.id}/withdraw`)
      .set("Authorization", auth)
      .expect(200);
    expect(withdrawn.body.data.status).toBe("closed");
    const audit = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "hotel_enquiry", entityId: row.id, action: "update" },
    });
    expect(audit.actorUserId).toBe(clients.a.userId);
    expect(audit.beforeJson).toEqual({ status: "submitted", outcome: null });
    expect(audit.afterJson).toEqual({ status: "closed", outcome: "withdrawn" });
    await http()
      .post(`/consultancy/enquiries/${row.id}/withdraw`)
      .set("Authorization", auth)
      .expect(409);
  });
});
