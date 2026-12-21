import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-ChatEnquiry";
const PREFIX = "e2e-chatenquiry";
const BASE = "/chat/conversations";
const DAY_MS = 24 * 60 * 60 * 1000;
const ENQUIRY = { dateFrom: "2099-11-20", dateTo: "2099-11-22", guestEstimate: 250 };

/**
 * Turn into a request (TW-98, W4 slice 4e, D-225): Sales raises a hotel-assistance enquiry from a
 * client's message. The enquiry is the client's (their own list shows it), submitted, with its event
 * naming live chat; the conversation becomes a hotel conversation linked to it, with AMPM's note in the
 * thread. A second link is refused; another conversation about the same hotel joins the open enquiry; a
 * client without hotel assistance, a staff message, a reader and the client are all refused.
 */
describe("Raising a hotel enquiry from live chat (e2e)", () => {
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
    const conversations = await prisma.conversation.findMany({
      where: { accountId: { in: accountIds } },
    });
    const ids = conversations.map((row) => row.id);
    await prisma.notification.deleteMany({
      where: { entityType: "conversation", entityId: { in: ids } },
    });
    await prisma.message.deleteMany({ where: { conversationId: { in: ids } } });
    await prisma.conversation.deleteMany({ where: { id: { in: ids } } });
    const enquiries = await prisma.hotelEnquiry.findMany({
      where: { accountId: { in: accountIds } },
    });
    const enquiryIds = enquiries.map((row) => row.id);
    await prisma.notification.deleteMany({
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
  async function opened(subject: string, body = "Can you find us a beach hotel?") {
    const response = await http()
      .post(BASE)
      .set("authorization", await as(subject))
      .send({ subject: "Beach wedding", body })
      .expect(201);
    const id: string = response.body.data.id;
    const message = await prisma.message.findFirstOrThrow({ where: { conversationId: id } });
    return { id, messageId: message.id };
  }
  const raise = async (subject: string, id: string, body: object, status = 201) =>
    http()
      .post(`${BASE}/${id}/enquiry`)
      .set("authorization", await as(subject))
      .send(body)
      .expect(status);

  it("raises the client's enquiry from their message, links the conversation and tells them", async () => {
    const { id, messageId } = await opened(clients.a.subject);
    const enquiry = { hotelId, ...ENQUIRY, notesClient: "Can you find us a beach hotel?" };
    const done = (await raise("local:sm", id, { messageId, enquiry })).body.data;
    expect(done).toMatchObject({ existing: false, conversation: { topic: "hotel", hotelId } });
    expect(done.conversation.hotelEnquiryId).toBe(done.enquiryId);

    const row = await prisma.hotelEnquiry.findUniqueOrThrow({ where: { id: done.enquiryId } });
    expect(row).toMatchObject({ requestedByUserId: clients.a.userId, status: "submitted" });
    const event = await prisma.hotelEnquiryEvent.findFirstOrThrow({
      where: { enquiryId: done.enquiryId },
    });
    expect(event).toMatchObject({ eventType: "submitted", summary: "Raised from live chat" });
    const note = await prisma.message.findFirstOrThrow({
      where: { conversationId: id, senderType: "system" },
    });
    expect(note.body).toContain(`${TAG} Palm Shore`);
    const own = await http()
      .get("/consultancy/enquiries")
      .set("authorization", await as(clients.a.subject))
      .expect(200);
    expect(own.body.data.items.map((item: { id: string }) => item.id)).toContain(done.enquiryId);

    await raise("local:sm", id, { messageId, enquiry }, 409);
    const again = await opened(clients.a.subject, "And the rooms?");
    // Hotel does not reach a general conversation at all: absence.
    await raise("local:ht", again.id, { messageId: again.messageId, enquiry }, 404);
    const linked = (await raise("local:sm", again.id, { messageId: again.messageId, enquiry })).body
      .data;
    expect(linked).toMatchObject({ existing: true, enquiryId: done.enquiryId });
  });

  it("refuses a client without hotel assistance, a staff message, a reader and the client", async () => {
    const enquiry = { hotelId, ...ENQUIRY };
    const b = await opened(clients.b.subject);
    const refused = (await raise("local:sm", b.id, { messageId: b.messageId, enquiry }, 400)).body;
    expect(refused.error.details[0].path).toBe("messageId");

    const a = await opened(clients.a.subject, "One more question");
    await http()
      .post(`${BASE}/${a.id}/messages`)
      .set("authorization", await as("local:sm"))
      .send({ body: "Happy to help." })
      .expect(201);
    const staffMessage = await prisma.message.findFirstOrThrow({
      where: { conversationId: a.id, senderType: "staff" },
    });
    await raise("local:sm", a.id, { messageId: staffMessage.id, enquiry }, 400);
    await raise("local:fa", a.id, { messageId: a.messageId, enquiry }, 403);
    await raise(clients.a.subject, a.id, { messageId: a.messageId, enquiry }, 404);
    const gone = { ...enquiry, dateFrom: "2020-11-20", dateTo: "2020-11-22" };
    const past = await raise("local:sm", a.id, { messageId: a.messageId, enquiry: gone }, 400);
    expect(past.body.error.details[0].path).toBe("enquiry.dateFrom");
  });
});
