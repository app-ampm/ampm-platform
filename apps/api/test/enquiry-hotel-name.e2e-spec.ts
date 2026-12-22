import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-HotelName";
const PREFIX = "e2e-hotel-name";
const HOTEL = `${TAG} Lake House`;
const INTERNAL_WORDS = "Net rate 18,000 for AMPM.";
const DAY_MS = 86_400_000;

/**
 * A client whose plan has ended keeps their enquiries (Q3), and each names its hotel, saved or not
 * (D-312). The name is all they gain: the hotel's page stays an absence to them.
 */
describe("The hotel's name on a client's enquiry (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let client: string;
  let hotelId: string;
  let enquiryId: string;

  const get = (path: string) => request(app.getHttpServer()).get(path).set("authorization", client);

  async function removeFixtures(): Promise<void> {
    const accounts = { name: { startsWith: TAG } };
    const owners = await prisma.clientAccount.findMany({ where: accounts, select: { id: true } });
    const accountId = { in: owners.map((owner) => owner.id) };
    await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
    await prisma.subscription.deleteMany({ where: { account: accounts } });
    await prisma.accountContact.deleteMany({ where: { account: accounts } });
    await prisma.clientAccount.deleteMany({ where: accounts });
    const users = { email: { startsWith: PREFIX } };
    await prisma.session.deleteMany({ where: { user: users } });
    await prisma.user.deleteMany({ where: users });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function hotel(): Promise<string> {
    const place = { slug: `${PREFIX}-udaipur`, country: "India", status: "active" } as const;
    const destination = await prisma.destination.create({
      data: { ...place, name: `${TAG} Udaipur` },
    });
    const row = await prisma.hotel.create({
      data: {
        destinationId: destination.id,
        name: HOTEL,
        slug: `${PREFIX}-lake-house`,
        descriptionClient: "A synthetic test hotel.",
        internalNotes: INTERNAL_WORDS,
        status: "active",
      },
    });
    return row.id;
  }

  /** A client whose only plan ran out yesterday, with one enquiry about a hotel they never saved. */
  async function endedClient(): Promise<string> {
    const subject = `local:${PREFIX}-ended`;
    const name = `${TAG} ended`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name,
        email: `${PREFIX}-ended@example.com`,
        status: "active",
        identitySubject: subject,
      },
    });
    const plan = await prisma.plan.findUniqueOrThrow({ where: { planKey: "discovery" } });
    const account = await prisma.clientAccount.create({
      data: {
        name,
        weddingDetailsAt: new Date(),
        contacts: { create: { name, relation: "primary", userId: user.id } },
        subscriptions: {
          create: {
            planId: plan.id,
            status: "expired",
            startsAt: new Date(Date.now() - 90 * DAY_MS),
            endsAt: new Date(Date.now() - DAY_MS),
          },
        },
      },
    });
    const enquiry = await prisma.hotelEnquiry.create({
      data: {
        accountId: account.id,
        hotelId,
        requestedByUserId: user.id,
        status: "client_decision",
        dateFrom: new Date("2027-02-14"),
        dateTo: new Date("2027-02-16"),
        guestEstimate: 120,
        notesInternal: INTERNAL_WORDS,
        submittedAt: new Date(),
      },
    });
    enquiryId = enquiry.id;
    return subject;
  }

  beforeAll(async () => {
    const api = await startApi();
    app = api.app;
    prisma = app.get(PrismaService);
    await removeFixtures();
    hotelId = await hotel();
    client = `Bearer ${await api.mint(await endedClient())}`;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("names a hotel they never saved, in the list and on the enquiry", async () => {
    const saved = await get("/hotels/saved").expect(200);
    expect(saved.body.data.items).toEqual([]);
    const list = await get("/consultancy/enquiries").expect(200);
    expect(list.body.data.items).toMatchObject([{ id: enquiryId, hotelName: HOTEL }]);
    const one = await get(`/consultancy/enquiries/${enquiryId}`).expect(200);
    expect(one.body.data.hotelName).toBe(HOTEL);
  });

  it("opens nothing else of the hotel: its page is an absence, and no internal word is sent", async () => {
    await get(`/hotels/${hotelId}`).expect(404);
    const list = await get("/consultancy/enquiries").expect(200);
    const one = await get(`/consultancy/enquiries/${enquiryId}`).expect(200);
    expect(JSON.stringify([list.body, one.body])).not.toContain("18,000");
    expect(Object.keys(one.body.data).filter((key) => key.startsWith("hotel"))).toEqual([
      "hotelId",
      "hotelName",
    ]);
  });
});
