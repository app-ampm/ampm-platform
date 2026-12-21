import type { NestExpressApplication } from "@nestjs/platform-express";
import { STAFF_ROLES } from "@ampm/policy";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Timeline";
const PREFIX = "e2e-timeline";
const HOTEL_WORDS = "Free, held to 31 Oct. Net rate 18,000 for AMPM.";
const NOTE = "They will drop the lawn rental at 120 rooms.";
const CLIENT_WORDS = "Your dates are free. The hotel will hold them until 31 October.";

/**
 * TW-27's composer end to end (D-261, AC-05.1): the hotel's reply stays with staff, the client reads the
 * words written for them and is told once, and their enquiry no longer says it waits for the hotel.
 */
describe("Enquiry timeline (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let hotelId: string;

  const http = () => request(app.getHttpServer());
  const token = async (subject: string) => `Bearer ${await mint(subject)}`;
  const ht = () => token(`local:${PREFIX}-ht`);

  async function removeFixtures(): Promise<void> {
    const accounts = { name: { startsWith: TAG } };
    const owners = await prisma.clientAccount.findMany({ where: accounts, select: { id: true } });
    const owned = { accountId: { in: owners.map((owner) => owner.id) } };
    const enquiries = await prisma.hotelEnquiry.findMany({
      where: owned,
      select: { id: true },
    });
    const ids = enquiries.map((e) => e.id);
    await prisma.notification.deleteMany({ where: { entityId: { in: ids } } });
    await prisma.hotelEnquiryEvent.deleteMany({ where: { enquiryId: { in: ids } } });
    await prisma.hotelEnquiry.deleteMany({ where: { id: { in: ids } } });
    await prisma.subscription.deleteMany({ where: owned });
    await prisma.payment.deleteMany({ where: owned });
    await prisma.accountContact.deleteMany({ where: owned });
    await prisma.clientAccount.deleteMany({ where: accounts });
    const users = { email: { startsWith: PREFIX } };
    await prisma.userRole.deleteMany({ where: { user: users } });
    await prisma.session.deleteMany({ where: { user: users } });
    await prisma.user.deleteMany({ where: users });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function user(suffix: string, userType: "client" | "staff"): Promise<string> {
    const row = await prisma.user.create({
      data: {
        userType,
        name: `${TAG} ${suffix}`,
        email: `${PREFIX}-${suffix}@example.com`,
        status: "active",
        identitySubject: `local:${PREFIX}-${suffix}`,
      },
      select: { id: true },
    });
    return row.id;
  }

  /** Buys the discovery plan with the stub payment, so the client reaches their requests. */
  async function subscribe(client: string): Promise<void> {
    const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const purchase = await http()
      .post("/crm/portal/subscriptions")
      .set("authorization", client)
      .send({ planId: plan.id })
      .expect(201);
    await http()
      .post("/crm/portal/complete-payment")
      .set("authorization", client)
      .send({ subscriptionId: purchase.body.data.subscriptionId })
      .expect(200);
  }

  /** A subscriber whose enquiry waits for the hotel; returns their token and the enquiry. */
  async function waitingClient(suffix: string): Promise<{ client: string; enquiryId: string }> {
    const userId = await user(suffix, "client");
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${suffix}`, status: "prospect", weddingDetailsAt: new Date() },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `${TAG} ${suffix}`, relation: "primary", userId },
    });
    const enquiry = await prisma.hotelEnquiry.create({
      data: {
        accountId: account.id,
        hotelId,
        requestedByUserId: userId,
        status: "awaiting_hotel",
        dateFrom: new Date("2027-02-14"),
        dateTo: new Date("2027-02-16"),
        guestEstimate: 120,
        submittedAt: new Date(),
        createdBy: userId,
      },
      select: { id: true },
    });
    const client = await token(`local:${PREFIX}-${suffix}`);
    await subscribe(client);
    return { client, enquiryId: enquiry.id };
  }

  const add = async (enquiryId: string, body: object, as?: string) =>
    http()
      .post(`/consultancy-admin/enquiries/${enquiryId}/events`)
      .set("authorization", as ?? (await ht()))
      .send(body);
  const readAsClient = (enquiryId: string, client: string) =>
    http().get(`/consultancy/enquiries/${enquiryId}`).set("authorization", client).expect(200);
  const notices = (enquiryId: string) =>
    prisma.notification.count({
      where: { entityId: enquiryId, templateKey: "enquiry.status_changed", channel: "in_app" },
    });

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    const destination = await prisma.destination.create({
      data: {
        name: `${TAG} Udaipur`,
        slug: `${PREFIX}-udaipur`,
        country: "India",
        status: "active",
      },
      select: { id: true },
    });
    const hotel = await prisma.hotel.create({
      data: {
        destinationId: destination.id,
        name: `${TAG} Lake House`,
        slug: `${PREFIX}-lake-house`,
        descriptionClient: "A synthetic test hotel.",
        status: "active",
      },
      select: { id: true },
    });
    hotelId = hotel.id;
    const htUserId = await user("ht", "staff");
    const role = await prisma.role.findUniqueOrThrow({ where: { roleKey: STAFF_ROLES.HT.key } });
    await prisma.userRole.create({ data: { userId: htUserId, roleId: role.id } });
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("keeps the hotel's words and the note from the client, who reads their own (AC-05.1)", async () => {
    const { client, enquiryId } = await waitingClient("told");
    const reply = { eventType: "hotel_response", summary: HOTEL_WORDS, internalOnly: false };
    const saved = await add(enquiryId, { ...reply, clientSummary: CLIENT_WORDS });
    expect(saved.status).toBe(201);
    expect(saved.body.data).toMatchObject({ summary: HOTEL_WORDS, internalOnly: true });
    expect((await add(enquiryId, { eventType: "negotiation_note", summary: NOTE })).status).toBe(
      201,
    );

    const seen = await readAsClient(enquiryId, client);
    expect(JSON.stringify(seen.body)).not.toContain("18,000");
    expect(JSON.stringify(seen.body)).not.toContain("lawn rental");
    const lines = seen.body.data.events.map((e: { eventType: string; summary: string }) => [
      e.eventType,
      e.summary,
    ]);
    expect(lines).toEqual(
      expect.arrayContaining([
        ["client_update", CLIENT_WORDS],
        ["status_change", "The hotel has replied"],
      ]),
    );
    expect(lines).toHaveLength(2);
    expect(seen.body.data.status).toBe("response_received");
    expect(await notices(enquiryId)).toBe(1);
  });

  it("tells the client nothing of a reply kept to staff", async () => {
    const { client, enquiryId } = await waitingClient("untold");
    await add(enquiryId, { eventType: "hotel_response", summary: HOTEL_WORDS });
    const seen = await readAsClient(enquiryId, client);
    expect(seen.body.data).toMatchObject({ status: "awaiting_hotel", events: [] });
    expect(await notices(enquiryId)).toBe(0);
  });

  it("is refused to a client, to staff who only read enquiries, and once it is closed", async () => {
    const { client, enquiryId } = await waitingClient("refused");
    const body = { eventType: "client_update", summary: CLIENT_WORDS };
    for (const as of [client, await token("local:sm"), await token("local:fa")]) {
      expect([403, 404]).toContain((await add(enquiryId, body, as)).status);
    }
    await prisma.hotelEnquiry.update({
      where: { id: enquiryId },
      data: { status: "closed", outcome: "declined", closedAt: new Date() },
    });
    expect((await add(enquiryId, body)).status).toBe(409);
    expect(await notices(enquiryId)).toBe(0);
  });
});
