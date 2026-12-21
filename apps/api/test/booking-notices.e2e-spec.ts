import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { ClientRemindersService } from "../src/modules/consultancy/client-reminders.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-BookNotice";
const PREFIX = "e2e-booknotice";

/**
 * What a client hears of their hotel visits and booking steps, over HTTP (D-265): each change to a visit
 * once, and one notice for the steps the team records in a sitting. Records are written straight to the
 * database; the changes go through the API as the Hotel team.
 */
describe("Visit and booking-step notices (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  const ids = { account: "", destination: "", client: "" };
  let hotels = 0;

  const http = () => request(app.getHttpServer());
  const ht = async () => `Bearer ${await mint(`local:${PREFIX}-ht`)}`;

  /** The client's in-app notices about one enquiry, oldest first, by key. */
  async function heard(enquiryId: string): Promise<string[]> {
    const rows = await prisma.notification.findMany({
      where: { recipientId: ids.client, channel: "in_app", entityId: enquiryId },
      orderBy: { id: "asc" },
      select: { templateKey: true },
    });
    return rows.map((row) => row.templateKey);
  }

  async function removeFixtures(): Promise<void> {
    const named = { startsWith: TAG };
    const users = { email: { startsWith: PREFIX } };
    const accounts = await prisma.clientAccount.findMany({ where: { name: named } });
    const ofAccounts = { accountId: { in: accounts.map((account) => account.id) } };
    await prisma.notification.deleteMany({
      where: {
        recipientId: { in: (await prisma.user.findMany({ where: users })).map((user) => user.id) },
      },
    });
    await prisma.siteVisit.deleteMany({ where: { enquiry: ofAccounts } });
    await prisma.bookingMilestone.deleteMany({ where: { enquiry: ofAccounts } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiry: ofAccounts } });
    await prisma.hotelEnquiry.deleteMany({ where: ofAccounts });
    await prisma.accountContact.deleteMany({ where: ofAccounts });
    await prisma.clientAccount.deleteMany({ where: { name: named } });
    await prisma.session.deleteMany({ where: { user: users } });
    await prisma.userRole.deleteMany({ where: { user: users } });
    await prisma.user.deleteMany({ where: users });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function person(userType: "staff" | "client"): Promise<string> {
    const suffix = userType === "staff" ? "ht" : "client";
    const role = await prisma.role.findFirstOrThrow({ where: { roleKey: "hotel_team" } });
    const user = await prisma.user.create({
      data: {
        userType,
        name: `${TAG} ${suffix}`,
        email: `${PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: `local:${PREFIX}-${suffix}`,
        ...(userType === "staff" ? { roles: { create: { roleId: role.id } } } : {}),
      },
    });
    return user.id;
  }

  /** A hotel of its own for each request: a client holds one open request per hotel. */
  async function newHotel(): Promise<string> {
    hotels += 1;
    const hotel = await prisma.hotel.create({
      data: {
        destinationId: ids.destination,
        name: `${TAG} Lake Palace ${hotels}`,
        slug: `${PREFIX}-lake-palace-${hotels}`,
        descriptionClient: "A synthetic test hotel.",
        status: "active",
      },
    });
    return hotel.id;
  }

  /** A fresh request whose hotel has answered, so a visit may be planned on it. */
  async function enquiry(): Promise<string> {
    const row = await prisma.hotelEnquiry.create({
      data: {
        accountId: ids.account,
        hotelId: await newHotel(),
        requestedByUserId: ids.client,
        status: "response_received",
        dateFrom: new Date("2099-04-10"),
        dateTo: new Date("2099-04-12"),
        guestEstimate: 150,
        submittedAt: new Date(),
      },
    });
    return row.id;
  }

  async function planVisit(enquiryId: string, scheduledAt: string): Promise<string> {
    const res = await http()
      .post("/consultancy-admin/site-visits")
      .set("authorization", await ht())
      .send({ enquiryId, scheduledAt, attendeesText: null })
      .expect(201);
    return res.body.data.id as string;
  }

  async function addStep(enquiryId: string, milestoneType: string): Promise<string> {
    const res = await http()
      .post("/consultancy-admin/booking-milestones")
      .set("authorization", await ht())
      .send({ enquiryId, milestoneType, dueAt: null, amount: null, contractId: null })
      .expect(201);
    return res.body.data.id as string;
  }

  async function move(path: string, status: string): Promise<void> {
    await http()
      .patch(`/consultancy-admin/${path}/status`)
      .set("authorization", await ht())
      .send({ status })
      .expect(200);
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await person("staff");
    ids.client = await person("client");
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} account`, status: "active" },
    });
    ids.account = account.id;
    await prisma.accountContact.create({
      data: { accountId: account.id, name: TAG, relation: "bride", userId: ids.client },
    });
    const destination = await prisma.destination.create({
      data: { name: TAG, slug: `${PREFIX}-udaipur`, country: "India", status: "active" },
    });
    ids.destination = destination.id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("tells the client of a visit once at each change, and not of the status it moved", async () => {
    const enquiryId = await enquiry();
    const visitId = await planVisit(enquiryId, "2099-02-10T00:00:00.000Z");
    expect(await heard(enquiryId)).toEqual(["visit.proposed"]);
    await move(`site-visits/${visitId}`, "confirmed");
    await http()
      .patch(`/consultancy-admin/site-visits/${visitId}`)
      .set("authorization", await ht())
      .send({ scheduledAt: "2099-02-11T00:00:00.000Z" })
      .expect(200);
    await move(`site-visits/${visitId}`, "cancelled");
    expect(await heard(enquiryId)).toEqual([
      "visit.proposed",
      "visit.confirmed",
      "visit.moved",
      "visit.cancelled",
    ]);
  });

  it("sends one notice for the steps added in a sitting, and one for those done", async () => {
    const enquiryId = await enquiry();
    const hold = await addStep(enquiryId, "hold_placed");
    const sent = await addStep(enquiryId, "contract_sent");
    await addStep(enquiryId, "advance_paid");
    expect(await heard(enquiryId)).toEqual(["booking.step_added"]);
    await move(`booking-milestones/${hold}`, "done");
    await move(`booking-milestones/${sent}`, "done");
    expect(await heard(enquiryId)).toEqual(["booking.step_added", "booking.step_done"]);
  });

  it("reminds the client once of a visit confirmed for tomorrow and a payment due soon", async () => {
    const enquiryId = await enquiry();
    const now = new Date("2099-02-09T03:00:00.000Z");
    const visit = { enquiryId, hotelId: await newHotel(), scheduledAt: new Date("2099-02-10") };
    await prisma.siteVisit.create({ data: { ...visit, status: "confirmed" } });
    const due = { enquiryId, dueAt: new Date("2099-02-12") };
    await prisma.bookingMilestone.create({ data: { ...due, milestoneType: "advance_paid" } });
    const reminders = app.get(ClientRemindersService);
    await reminders.run(now);
    await reminders.run(now);
    expect((await heard(enquiryId)).sort()).toEqual(["booking.step_due_soon", "visit.reminder"]);
  });

  it("reminds no one of a visit nobody confirmed, a step of AMPM's own, or a closed request", async () => {
    const enquiryId = await enquiry();
    const closed = await enquiry();
    await prisma.hotelEnquiry.update({ where: { id: closed }, data: { status: "closed" } });
    const visit = { hotelId: await newHotel(), scheduledAt: new Date("2099-02-10") };
    await prisma.siteVisit.createMany({
      data: [
        { ...visit, enquiryId, status: "proposed" },
        { ...visit, enquiryId: closed, status: "confirmed" },
      ],
    });
    await prisma.bookingMilestone.create({
      data: { enquiryId, milestoneType: "contract_sent", dueAt: new Date("2099-02-10") },
    });
    await app.get(ClientRemindersService).run(new Date("2099-02-09T03:00:00.000Z"));
    expect(await heard(enquiryId)).toEqual([]);
    expect(await heard(closed)).toEqual([]);
  });

  it("emails the client beside each notice, linking to their request", async () => {
    const enquiryId = await enquiry();
    await planVisit(enquiryId, "2099-02-10T00:00:00.000Z");
    const emails = await prisma.notification.findMany({
      where: { recipientId: ids.client, channel: "email", entityId: enquiryId },
      select: { templateKey: true },
    });
    expect(emails).toEqual([{ templateKey: "visit.proposed" }]);
  });
});
