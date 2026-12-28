import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Fixtures share this account-name prefix and contact-email prefix, so cleanup is self-contained. */
const TAG = "E2E-Chat";
const EMAIL_PREFIX = "e2e-chat";
const BASE = "/chat/conversations";

/**
 * Live chat over REST end to end (W4 slice 4a, D-220): a client opens a conversation and Sales
 * answers; unread counts and read receipts per side; history pages newest first; Hotel handles only
 * hotel conversations; Finance reads but cannot write; another account's conversation is absent;
 * closing and reopening; assigning only to staff whose grants reach the conversation.
 */
describe("Live chat (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  const clients: Record<"a" | "b", { accountId: string; subject: string }> = {
    a: { accountId: "", subject: "" },
    b: { accountId: "", subject: "" },
  };
  let enquiryId = "";

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const conversations = await prisma.conversation.findMany({
      where: { accountId: { in: accountIds } },
      select: { id: true },
    });
    const ids = conversations.map((row) => row.id);
    const ofThem = { where: { entityType: "conversation", entityId: { in: ids } } };
    await removeAuditEvents(prisma, ofThem);
    await prisma.notification.deleteMany(ofThem);
    await prisma.message.deleteMany({ where: { conversationId: { in: ids } } });
    await prisma.conversation.deleteMany({ where: { id: { in: ids } } });
    await prisma.hotelEnquiry.deleteMany({ where: { accountId: { in: accountIds } } });
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(key: "a" | "b"): Promise<string> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${key}`, status: "active" },
      select: { id: true },
    });
    const subject = `local:${EMAIL_PREFIX}-${key}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `Client ${key.toUpperCase()}`,
        email: `${EMAIL_PREFIX}-${key}@example.com`,
        status: "active",
        identitySubject: subject,
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `Client ${key}`, relation: "primary", userId: user.id },
    });
    clients[key] = { accountId: account.id, subject };
    return user.id;
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    const userA = await provision("a");
    await provision("b");
    const hotel = await prisma.hotel.findFirstOrThrow({
      where: { deletedAt: null },
      select: { id: true },
    });
    enquiryId = (
      await prisma.hotelEnquiry.create({
        data: {
          accountId: clients.a.accountId,
          hotelId: hotel.id,
          requestedByUserId: userA,
          status: "submitted",
          dateFrom: new Date("2027-03-24"),
          dateTo: new Date("2027-03-26"),
          guestEstimate: 120,
          submittedAt: new Date(),
        },
        select: { id: true },
      })
    ).id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;
  const open = async (subject: string, body: object, status = 201) =>
    http()
      .post(BASE)
      .set("authorization", await as(subject))
      .send(body)
      .expect(status);
  const send = async (subject: string, id: string, body: string, status = 201) =>
    http()
      .post(`${BASE}/${id}/messages`)
      .set("authorization", await as(subject))
      .send({ body })
      .expect(status);
  const get = async (subject: string, path: string, status = 200) =>
    http()
      .get(path)
      .set("authorization", await as(subject))
      .expect(status);

  it("lets a client open a conversation Sales answers, with unread counts and read receipts per side", async () => {
    const opened = await open(clients.a.subject, { subject: "Our dates", body: "Is March free?" });
    const id: string = opened.body.data.id;
    expect(opened.body.data).toMatchObject({ status: "open", topic: "general", unreadCount: 0 });

    const sales = await get("local:sm", `${BASE}?status=active`);
    expect(sales.body.data.items.find((row: { id: string }) => row.id === id)).toMatchObject({
      unreadCount: 1,
    });
    await send("local:sm", id, "Yes, March is open.");
    await send("local:sm", id, "Shall we hold dates?");

    const mine = await get(clients.a.subject, BASE);
    expect(mine.body.data.items).toEqual([
      expect.objectContaining({
        id,
        status: "waiting_on_client",
        unreadCount: 2,
        lastMessage: expect.objectContaining({ body: "Shall we hold dates?" }),
      }),
    ]);
    const first = await get(clients.a.subject, `${BASE}/${id}/messages?limit=2`);
    expect(first.body.data.items.map((m: { body: string }) => m.body)).toEqual([
      "Shall we hold dates?",
      "Yes, March is open.",
    ]);
    expect(first.body.data.items[0]).toMatchObject({
      mine: false,
      senderType: "staff",
      readAt: null,
    });
    const rest = await get(
      clients.a.subject,
      `${BASE}/${id}/messages?limit=2&cursor=${first.body.data.nextCursor}`,
    );
    expect(rest.body.data).toMatchObject({
      items: [expect.objectContaining({ body: "Is March free?", mine: true })],
      nextCursor: null,
    });

    expect((await get(clients.a.subject, `${BASE}/unread`)).body.data).toEqual({
      conversations: 1,
      messages: 2,
    });
    expect((await get(clients.b.subject, `${BASE}/unread`)).body.data).toEqual({
      conversations: 0,
      messages: 0,
    });
    const read = await http()
      .post(`${BASE}/${id}/read`)
      .set("authorization", await as(clients.a.subject))
      .expect(200);
    expect(read.body.data).toEqual({ marked: 2 });
    expect((await get(clients.a.subject, `${BASE}/unread`)).body.data).toEqual({
      conversations: 0,
      messages: 0,
    });
    const staffView = await get("local:sm", `${BASE}/${id}/messages`);
    expect(staffView.body.data.items[0]).toMatchObject({ mine: true, readAt: expect.any(String) });
  });

  it("keeps each account's conversations to itself, and the client's account their own", async () => {
    const opened = await open(clients.a.subject, { subject: "Private", body: "Only us" });
    await get(clients.b.subject, `${BASE}/${opened.body.data.id}`, 404);
    await send(clients.b.subject, opened.body.data.id, "Hello?", 404);
    expect((await get(clients.b.subject, BASE)).body.data.items).toEqual([]);
    await open(clients.a.subject, { accountId: clients.b.accountId, subject: "x", body: "y" }, 400);
    await open("local:sm", { subject: "x", body: "y" }, 400);
    await http().get(BASE).expect(401);
  });

  it("gives Hotel the hotel conversations only, and Finance a read with no reply", async () => {
    const general = (
      await open(clients.a.subject, { subject: "Payments", body: "When is it due?" })
    ).body.data;
    const hotel = (
      await open(clients.a.subject, {
        subject: "Rooms",
        body: "Sea view?",
        hotelEnquiryId: enquiryId,
      })
    ).body.data;
    expect(hotel).toMatchObject({
      topic: "hotel",
      hotelEnquiryId: enquiryId,
      hotelId: expect.any(String),
    });
    await open(clients.b.subject, { subject: "x", body: "y", hotelEnquiryId: enquiryId }, 404);

    const seen = (await get("local:ht", `${BASE}?status=all&limit=100`)).body.data.items.map(
      (row: { id: string }) => row.id,
    );
    expect(seen).toContain(hotel.id);
    expect(seen).not.toContain(general.id);
    await get("local:ht", `${BASE}/${general.id}`, 404);
    await send("local:ht", hotel.id, "Yes, 40 sea-view rooms.");

    await get("local:fa", `${BASE}/${general.id}`);
    await send("local:fa", general.id, "Finance here", 403);
    // A Project Manager reaches only their weddings' conversations; these subscriber ones have none.
    const pm = (await get("local:pm", `${BASE}?status=all&limit=100`)).body.data.items;
    expect(pm.map((row: { id: string }) => row.id)).not.toContain(general.id);
    await get("local:pm", `${BASE}/${hotel.id}`, 404);
  });

  it("gives staff the console's settings and a client panel, and the client neither (D-223)", async () => {
    const settings = (await get("local:sm", "/chat/console")).body.data;
    expect(settings.cannedReplies.length * settings.unassignedAlertMinutes).toBeGreaterThan(0);
    await get(clients.a.subject, "/chat/console", 404);
    const about = await open(clients.a.subject, {
      subject: "Visit",
      body: "Sunday?",
      hotelEnquiryId: enquiryId,
    });
    const general = await open(clients.a.subject, { subject: "Plans", body: "Hello" });
    const panel = (await get("local:sm", `${BASE}/${about.body.data.id}/context`)).body.data;
    expect(panel).toMatchObject({
      account: { id: clients.a.accountId, name: `${TAG} a`, status: "active" },
      subscription: null,
      enquiries: [
        { id: enquiryId, status: "submitted", dateFrom: "2027-03-24", dateTo: "2027-03-26" },
      ],
    });
    expect(panel.enquiries[0].hotelName).toBe(panel.hotel.name); // the hotel the conversation is about
    expect(JSON.stringify(panel)).not.toMatch(/budget|notes|email|phone/i);
    await get(clients.a.subject, `${BASE}/${about.body.data.id}/context`, 404);
    await get("local:ht", `${BASE}/${about.body.data.id}/context`);
    await get("local:ht", `${BASE}/${general.body.data.id}/context`, 404);
  });

  it("closes, reopens with a new message, and assigns only to staff who can handle it", async () => {
    const general = (await open(clients.a.subject, { subject: "Visit", body: "Can we visit?" }))
      .body.data;
    const hotel = (
      await open(clients.a.subject, {
        subject: "Menus",
        body: "Veg menu?",
        hotelEnquiryId: enquiryId,
      })
    ).body.data;
    const ht = await prisma.user.findFirstOrThrow({
      where: { identitySubject: "local:ht" },
      select: { id: true },
    });
    const sm = await as("local:sm");

    const handlers = (await get("local:sm", `${BASE}/${general.id}/assignees`)).body.data.items.map(
      (u: { id: string }) => u.id,
    );
    expect(handlers).not.toContain(ht.id);
    await http()
      .patch(`${BASE}/${general.id}/assignment`)
      .set("authorization", sm)
      .send({ assignedUserId: ht.id })
      .expect(400);
    const assigned = await http()
      .patch(`${BASE}/${hotel.id}/assignment`)
      .set("authorization", sm)
      .send({ assignedUserId: ht.id })
      .expect(200);
    expect(assigned.body.data.assignee).toMatchObject({ id: ht.id });
    expect(
      (await get("local:ht", `${BASE}?assignee=me`)).body.data.items.map(
        (row: { id: string }) => row.id,
      ),
    ).toEqual([hotel.id]);
    await http()
      .patch(`${BASE}/${hotel.id}/assignment`)
      .set("authorization", await as(clients.a.subject))
      .send({ assignedUserId: null })
      .expect(404);

    const closed = await http()
      .post(`${BASE}/${general.id}/close`)
      .set("authorization", await as(clients.a.subject))
      .expect(200);
    expect(closed.body.data).toMatchObject({ status: "closed", closedAt: expect.any(String) });
    await http().post(`${BASE}/${general.id}/close`).set("authorization", sm).expect(409);
    await send(clients.a.subject, general.id, "One more thing");
    expect((await get(clients.a.subject, `${BASE}/${general.id}`)).body.data).toMatchObject({
      status: "open",
      closedAt: null,
    });

    const audits = await prisma.auditEvent.findMany({
      where: { entityType: "conversation", entityId: { in: [general.id, hotel.id] } },
    });
    expect(audits.map((row) => row.action).sort()).toEqual([
      "create",
      "create",
      "update",
      "update",
    ]);
  });
});
