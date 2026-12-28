import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const PREFIX = "e2e-season-";
const MISSING = "0193a8b0-0000-7000-8000-00000000dead";
const INTERNAL_NOTE = "e2e-season internal: negotiated 12% off";

interface CardBody {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly verificationId: string | null;
  readonly internalNotes: string | null;
  readonly items: readonly { readonly roomCategoryId: string | null }[];
}

/**
 * A rate card's season and the staff preview of a hotel (TW-21, TW-23; W7 slice 7c-2, D-236). Duplicating
 * copies the card and its live items into a new unverified draft, leaving behind an item whose room was
 * removed; retiring takes the card off the client page and makes it read-only. The preview is the client
 * page's own serializer, for a hotel in any status.
 */
describe("Rate card season and client preview (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let ht: string;
  let pm: string;
  let client: string;
  let hotelId: string;
  let draftHotelId: string;
  let cardId: string;
  let liveRoomId: string;

  const api = () => request(app.getHttpServer());
  const cardsPath = (id = cardId) => `/hotels-admin/hotels/${hotelId}/rate-cards/${id}`;

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = hotels.map((h) => h.id);
    if (ids.length > 0) {
      const cards = await prisma.hotelRateCard.findMany({
        where: { hotelId: { in: ids } },
        select: { id: true },
      });
      const cardIds = cards.map((c) => c.id);
      await removeAuditEvents(prisma, {
        where: { entityType: "hotel_rate_card", entityId: { in: cardIds } },
      });
      await prisma.hotelRateItem.deleteMany({ where: { rateCardId: { in: cardIds } } });
      await prisma.hotelRateCard.deleteMany({ where: { id: { in: cardIds } } });
      await prisma.hotelVerification.deleteMany({ where: { hotelId: { in: ids } } });
      await prisma.hotelRoomCategory.deleteMany({ where: { hotelId: { in: ids } } });
      await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seedCard(): Promise<void> {
    const live = await prisma.hotelRoomCategory.create({ data: { hotelId, name: "Lake Suite" } });
    const gone = await prisma.hotelRoomCategory.create({
      data: { hotelId, name: "Old Wing", deletedAt: new Date() },
    });
    liveRoomId = live.id;
    const verification = await prisma.hotelVerification.create({
      data: {
        hotelId,
        fieldGroup: "rates",
        status: "verified",
        source: "contract",
        verifiedAt: new Date(),
        nextDueAt: new Date(Date.now() + 90 * 86_400_000),
      },
    });
    const card = await prisma.hotelRateCard.create({
      data: {
        hotelId,
        name: "Wedding season 2026-27",
        validFrom: new Date("2026-10-01"),
        validTo: new Date("2027-03-31"),
        status: "verified",
        verificationId: verification.id,
        internalNotes: INTERNAL_NOTE,
      },
    });
    cardId = card.id;
    const item = {
      rateCardId: card.id,
      itemType: "room_rate" as const,
      unit: "per_night" as const,
    };
    await prisma.hotelRateItem.createMany({
      data: [
        { ...item, roomCategoryId: live.id, amount: "24000", clientVisible: true },
        { ...item, roomCategoryId: gone.id, amount: "18000", clientVisible: true },
        { ...item, itemType: "per_plate_veg", unit: "per_plate", amount: "3500" },
      ],
    });
  }

  beforeAll(async () => {
    let mint: (subject: string) => Promise<string>;
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    ht = `Bearer ${await mint("local:ht")}`;
    pm = `Bearer ${await mint("local:pm")}`;
    client = `Bearer ${await mint("local:client")}`;
    await removeFixtures();
    const destinationId = (
      await prisma.destination.create({
        data: { name: "E2E Season Destination", slug: `${PREFIX}dest`, country: "India" },
      })
    ).id;
    const hotel = (slug: string, status: "active" | "draft") =>
      prisma.hotel.create({
        data: { destinationId, name: `E2E Season ${slug}`, slug: `${PREFIX}${slug}`, status },
      });
    hotelId = (await hotel("active", "active")).id;
    draftHotelId = (await hotel("draft", "draft")).id;
    await seedCard();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const preview = (id: string, auth = pm) =>
    api().get(`/hotels-admin/hotels/${id}/client-preview`).set("Authorization", auth);

  it("previews the client page for any status, with only what a client sees", async () => {
    const active = await preview(hotelId).expect(200);
    expect(active.body.data).toMatchObject({ status: "active", visibleToClients: true });
    expect(active.body.data.hotel.name).toBe("E2E Season active");
    // The live room's rate shows; the hidden food item and the card's internal note never do.
    expect(active.body.data.hotel.rates.items).toHaveLength(2);
    expect(JSON.stringify(active.body)).not.toContain(INTERNAL_NOTE);
    const draft = await preview(draftHotelId).expect(200);
    expect(draft.body.data).toMatchObject({ status: "draft", visibleToClients: false });
    await preview(MISSING).expect(404);
    await preview(hotelId, client).expect(404); // a staff route: a client is denied as absent
  });

  it("duplicates a card for the next season as an unverified draft, without removed rooms", async () => {
    const res = await api()
      .post(`${cardsPath()}/duplicate`)
      .set("Authorization", ht)
      .send({ name: "Wedding season 2027-28", validFrom: "2027-10-01", validTo: "2028-03-31" })
      .expect(201);
    const copy: CardBody = res.body.data.card;
    expect(res.body.data.skippedItems).toBe(1);
    expect(copy).toMatchObject({
      name: "Wedding season 2027-28",
      status: "draft",
      validFrom: "2027-10-01",
      validTo: "2028-03-31",
      verificationId: null,
      internalNotes: INTERNAL_NOTE,
    });
    expect(copy.items.map((i) => i.roomCategoryId).sort()).toEqual([liveRoomId, null].sort());
    const source = await api().get(cardsPath()).set("Authorization", ht).expect(200);
    expect(source.body.data).toMatchObject({ status: "verified" });
    expect(source.body.data.items).toHaveLength(3);
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "hotel_rate_card", entityId: copy.id, action: "create" },
    });
    expect(audit?.afterJson).toMatchObject({ duplicatedFrom: cardId, items: 2, skippedItems: 1 });
    // The draft copy is not on the client page until it is verified.
    expect((await preview(hotelId)).body.data.hotel.rates.items).toHaveLength(2);
  });

  it("refuses a duplicate to other roles, an inverted season and an unknown card", async () => {
    const body = { name: "Copy", validFrom: "2027-10-01", validTo: "2028-03-31" };
    await api().post(`${cardsPath()}/duplicate`).set("Authorization", pm).send(body).expect(403);
    await api()
      .post(`${cardsPath()}/duplicate`)
      .set("Authorization", ht)
      .send({ ...body, validFrom: "2028-04-01" })
      .expect(400);
    await api()
      .post(`${cardsPath(MISSING)}/duplicate`)
      .set("Authorization", ht)
      .send(body)
      .expect(404);
  });

  it("retires a card: off the client page, read-only, audited, once", async () => {
    await api().post(`${cardsPath()}/retire`).set("Authorization", pm).expect(403);
    const res = await api().post(`${cardsPath()}/retire`).set("Authorization", ht).expect(200);
    expect(res.body.data.status).toBe("retired");
    const audit = await prisma.auditEvent.findFirst({
      where: { entityType: "hotel_rate_card", entityId: cardId, action: "update" },
      orderBy: { occurredAt: "desc" },
    });
    expect(audit?.beforeJson).toEqual({ status: "verified" });
    expect(audit?.afterJson).toEqual({ status: "retired" });
    expect((await preview(hotelId)).body.data.hotel.rates.items).toHaveLength(0);
    await api().post(`${cardsPath()}/retire`).set("Authorization", ht).expect(409);
    await api().patch(cardsPath()).set("Authorization", ht).send({ name: "Again" }).expect(409);
    await api()
      .post(`${cardsPath()}/items`)
      .set("Authorization", ht)
      .send({ itemType: "other", unit: "per_event", amount: { minor: 100, currency: "INR" } })
      .expect(409);
    // A retired card can still be duplicated for a new season.
    await api()
      .post(`${cardsPath()}/duplicate`)
      .set("Authorization", ht)
      .send({ name: "Wedding season 2028-29" })
      .expect(201);
  });
});
