import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { HotelEnquiryStatus } from "../src/generated/prisma/client.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Queue";
const PREFIX = "e2e-queue";
const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

/** Each client's enquiry of the one hotel, written in this order: when they sent it, and where it stands. */
const SENT: readonly (readonly [string, HotelEnquiryStatus, number | null])[] = [
  ["closed long ago", "closed", 90],
  ["with the hotel", "awaiting_hotel", 20],
  ["hotel answered", "response_received", 9],
  ["no sending day", "submitted", null],
  ["new, 5 days", "submitted", 5],
  ["client decides", "client_decision", 3],
  ["new, 2 days", "submitted", 2],
  ["still a draft", "draft", null],
  ["booked", "confirmed", 40],
];

/**
 * The staff queue's order (festival-night.md §8): longest wait first, what waits on AMPM before what waits
 * on someone else, and what is done last, newest first. It holds from page to page.
 */
describe("The order of the staff enquiry queue (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let hotelId: string;
  let destinationId: string;
  let clientId: string;

  async function removeEnquiries(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountId = { in: accounts.map(({ id }) => id) };
    await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
    await prisma.clientAccount.deleteMany({ where: { id: accountId } });
  }

  async function removeFixtures(): Promise<void> {
    await removeEnquiries();
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  const addAccount = (name: string) =>
    prisma.clientAccount.create({ data: { name: `${TAG} ${name}` }, select: { id: true } });

  const addHotel = (name: string) =>
    prisma.hotel.create({
      data: {
        destinationId,
        name: `${TAG} ${name}`,
        slug: `${PREFIX}-${name}`,
        descriptionClient: "A synthetic test hotel.",
        status: "active",
      },
      select: { id: true },
    });

  const addEnquiry = (
    accountId: string,
    atHotel: string,
    status: HotelEnquiryStatus,
    sent: number | null,
  ) =>
    prisma.hotelEnquiry.create({
      data: {
        accountId,
        hotelId: atHotel,
        requestedByUserId: clientId,
        status,
        dateFrom: new Date("2027-03-24"),
        dateTo: new Date("2027-03-26"),
        guestEstimate: 120,
        submittedAt: sent === null ? null : daysAgo(sent),
      },
      select: { id: true },
    });

  interface Page {
    readonly names: string[];
    readonly nextCursor: string | null;
  }

  async function list(query: Record<string, string>): Promise<Page> {
    const answer = await request(app.getHttpServer())
      .get("/consultancy-admin/enquiries")
      .query(query)
      .set("authorization", `Bearer ${await mint("local:admin")}`)
      .expect(200);
    const { items, nextCursor } = answer.body.data;
    return {
      names: items.map((item: { accountName: string }) => item.accountName.replace(`${TAG} `, "")),
      nextCursor,
    };
  }

  /** The queue of this hotel, `limit` at a time; `between` runs after the first page. */
  async function readInPages(
    limit: number,
    between: () => Promise<unknown> = async () => undefined,
  ) {
    const pages: string[][] = [];
    let cursor: string | null = null;
    do {
      const page: Page = await list({
        hotelId,
        limit: String(limit),
        ...(cursor ? { cursor } : {}),
      });
      pages.push(page.names);
      cursor = page.nextCursor;
      if (pages.length === 1) await between();
      // A list that repeats itself would never end.
    } while (cursor !== null && pages.length <= SENT.length);
    return pages;
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    destinationId = (
      await prisma.destination.create({
        data: { name: `${TAG} Jaipur`, slug: `${PREFIX}-jaipur`, country: "India" },
        select: { id: true },
      })
    ).id;
    hotelId = (await addHotel("rose-fort")).id;
    clientId = (
      await prisma.user.create({
        data: {
          userType: "client",
          name: `${TAG} client`,
          email: `${PREFIX}-client@example.com`,
          status: "active",
          identitySubject: `local:${PREFIX}-client`,
        },
        select: { id: true },
      })
    ).id;
  });

  beforeEach(async () => {
    await removeEnquiries();
    for (const [name, status, sent] of SENT)
      await addEnquiry((await addAccount(name)).id, hotelId, status, sent);
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("puts the longest wait on AMPM first, then on others, and what is done last", async () => {
    expect((await list({ hotelId })).names).toEqual([
      "hotel answered",
      "new, 5 days",
      "new, 2 days",
      "no sending day",
      "with the hotel",
      "client decides",
      "booked",
      "closed long ago",
    ]);
  });

  it.each([1, 2, 3, 4])(
    "keeps the order from page to page, %i at a time, none twice and none left out",
    async (limit) => {
      const pages = await readInPages(limit);
      expect(pages.flat()).toEqual((await list({ hotelId })).names);
      expect(pages).toHaveLength(Math.ceil(8 / limit));
    },
  );

  it("keeps the order for moments finer than a millisecond, as SQL writes them", async () => {
    await prisma.$executeRaw`
      UPDATE hotel_enquiries
      SET submitted_at = submitted_at + interval '400 microseconds',
          created_at = created_at + interval '400 microseconds'
      WHERE hotel_id = ${hotelId}::uuid`;
    expect((await readInPages(1)).flat()).toEqual((await list({ hotelId })).names);
  });

  it("goes on from the same place when the last one read has moved on meanwhile", async () => {
    const answered = () =>
      prisma.hotelEnquiry.updateMany({
        where: { hotelId, status: "submitted", submittedAt: { gte: daysAgo(3) } },
        data: { status: "awaiting_hotel" },
      });
    const [, second] = await readInPages(3, answered);
    expect(second?.[0]).toBe("no sending day");
  });

  it("orders one stage the same way", async () => {
    expect((await list({ hotelId, stage: "with_hotel" })).names).toEqual([
      "hotel answered",
      "with the hotel",
    ]);
  });

  it("keeps one client's enquiries newest first: that is their history, not a queue", async () => {
    const { id } = await addAccount("regular");
    const [udaipur, goa] = [await addHotel("lake"), await addHotel("beach")];
    const older = await addEnquiry(id, udaipur.id, "submitted", 9);
    const newer = await addEnquiry(id, goa.id, "awaiting_hotel", 1);
    const answer = await request(app.getHttpServer())
      .get("/consultancy-admin/enquiries")
      .query({ accountId: id })
      .set("authorization", `Bearer ${await mint("local:admin")}`)
      .expect(200);
    const ids = answer.body.data.items.map((item: { id: string }) => item.id);
    expect(ids).toEqual([newer.id, older.id]);
  });

  it("refuses a cursor it never gave (400)", async () => {
    await request(app.getHttpServer())
      .get("/consultancy-admin/enquiries")
      .query({ cursor: "the-second-page" })
      .set("authorization", `Bearer ${await mint("local:admin")}`)
      .expect(400);
  });
});
