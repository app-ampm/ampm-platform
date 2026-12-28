import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

const PREFIX = "e2e-vqueue-";
const DAY = 24 * 60 * 60 * 1000;
const MISSING = "0193a8b0-0000-7000-8000-00000000dead";

interface QueueRow {
  readonly id: string;
  readonly hotelName: string;
  readonly fieldGroup: string;
  readonly status: string;
  readonly verifiedByName: string | null;
}

/**
 * The verification queue and the catalogue's freshness filter (TW-21, TW-24; W7 slice 7c-1, D-235). A
 * group's state is its newest verification: a superseded stale row never makes a hotel stale. The queue
 * lists active hotels' groups that are stale or due soon, soonest first; recording several groups of one
 * hotel lands whole, with an audit row each, and only for the roles that record.
 */
describe("Hotel verification queue (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let destinationId: string;
  const hotel: Record<"current" | "stale" | "never" | "draft", string> = {
    current: "",
    stale: "",
    never: "",
    draft: "",
  };

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = hotels.map((h) => h.id);
    if (ids.length > 0) {
      const rows = await prisma.hotelVerification.findMany({
        where: { hotelId: { in: ids } },
        select: { id: true },
      });
      await removeAuditEvents(prisma, {
        where: { entityType: "hotel_verification", entityId: { in: rows.map((r) => r.id) } },
      });
      await prisma.hotelVerification.deleteMany({ where: { hotelId: { in: ids } } });
      await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function createHotel(key: keyof typeof hotel, status: "active" | "draft"): Promise<void> {
    const row = await prisma.hotel.create({
      data: { destinationId, name: `E2E Queue ${key}`, slug: `${PREFIX}${key}`, status },
    });
    hotel[key] = row.id;
  }

  async function verification(
    hotelId: string,
    fieldGroup: "profile" | "rooms" | "rates",
    ageDays: number,
    status: "verified" | "stale",
  ): Promise<void> {
    const verifiedAt = new Date(Date.now() - ageDays * DAY);
    await prisma.hotelVerification.create({
      data: {
        hotelId,
        fieldGroup,
        status,
        source: "phone",
        verifiedAt,
        nextDueAt: new Date(verifiedAt.getTime() + 90 * DAY),
      },
    });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    destinationId = (
      await prisma.destination.create({
        data: { name: "E2E Queue Destination", slug: `${PREFIX}dest`, country: "India" },
      })
    ).id;
    await createHotel("current", "active");
    await createHotel("stale", "active");
    await createHotel("never", "active");
    await createHotel("draft", "draft");
    // Current: rooms fresh; rates re-checked after an old row went stale (superseded, not stale).
    await verification(hotel.current, "rooms", 1, "verified");
    await verification(hotel.current, "rates", 200, "stale");
    await verification(hotel.current, "rates", 5, "verified");
    // Stale: profile stale; rooms verified 80 days ago, so due in 10.
    await verification(hotel.stale, "profile", 120, "stale");
    await verification(hotel.stale, "rooms", 80, "verified");
    // A draft hotel's stale group stays out of the queue.
    await verification(hotel.draft, "profile", 120, "stale");
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;

  async function catalogue(freshness: string): Promise<string[]> {
    const res = await http()
      .get(`/hotels-admin/hotels?destinationId=${destinationId}&freshness=${freshness}`)
      .set("authorization", await as("local:ht"))
      .expect(200);
    return res.body.data.items.map((h: { name: string }) => h.name).sort();
  }

  async function queue(query = "", subject = "local:ht") {
    const res = await http()
      .get(`/hotels-admin/verification-queue?destinationId=${destinationId}&${query}`)
      .set("authorization", await as(subject))
      .expect(200);
    const rows: QueueRow[] = res.body.data.items;
    return {
      rows: rows.map((r) => `${r.hotelName.replace("E2E Queue ", "")}/${r.fieldGroup}/${r.status}`),
      raw: rows,
      nextCursor: res.body.data.nextCursor,
      dueSoonDays: res.body.data.dueSoonDays,
    };
  }

  it("filters the catalogue by each group state, a superseded stale row not counting", async () => {
    expect(await catalogue("current")).toEqual(["E2E Queue current"]);
    expect(await catalogue("any_stale")).toEqual(["E2E Queue draft", "E2E Queue stale"]);
    expect(await catalogue("never_verified")).toEqual(["E2E Queue never"]);
  });

  it("lists active hotels' stale and due-soon groups, soonest first, then everything", async () => {
    const due = await queue();
    expect(due.rows).toEqual(["stale/profile/stale", "stale/rooms/verified"]);
    expect(due.dueSoonDays).toBe(30);
    const all = await queue("all=true");
    expect(all.rows).toEqual([
      "stale/profile/stale",
      "stale/rooms/verified",
      "current/rates/verified",
      "current/rooms/verified",
    ]);
    expect((await queue("all=true&fieldGroup=rooms")).rows).toEqual([
      "stale/rooms/verified",
      "current/rooms/verified",
    ]);
    expect((await queue("", "local:pm")).rows).toHaveLength(2);
  });

  it("pages by due date and id", async () => {
    const first = await queue("limit=1");
    expect(first.rows).toEqual(["stale/profile/stale"]);
    expect(first.nextCursor).toBe(first.raw[0]!.id);
    const second = await queue(`limit=1&cursor=${first.nextCursor}`);
    expect(second.rows).toEqual(["stale/rooms/verified"]);
    expect(second.nextCursor).toBeNull();
  });

  it("refuses a bad bulk record whole, and a role that does not record", async () => {
    const url = `/hotels-admin/hotels/${hotel.stale}/verifications/bulk`;
    const ok = { fieldGroups: ["profile", "rooms"], source: "phone" };
    await http()
      .post(url)
      .set("authorization", await as("local:pm"))
      .send(ok)
      .expect(403);
    await http()
      .post(url)
      .set("authorization", await as("local:ht"))
      .send({ ...ok, fieldGroups: ["rooms", "rooms"] })
      .expect(400);
    await http()
      .post(url)
      .set("authorization", await as("local:ht"))
      .send({ ...ok, verifiedAt: new Date(Date.now() + 2 * DAY).toISOString() })
      .expect(400);
    await http()
      .post(url)
      .set("authorization", await as("local:ht"))
      .send({ ...ok, source: "hotel_form" })
      .expect(400);
    await http()
      .post(`/hotels-admin/hotels/${MISSING}/verifications/bulk`)
      .set("authorization", await as("local:ht"))
      .send(ok)
      .expect(404);
    expect((await queue()).rows).toHaveLength(2);
  });

  it("records several groups at once, each audited, and the hotel leaves the queue", async () => {
    const res = await http()
      .post(`/hotels-admin/hotels/${hotel.stale}/verifications/bulk`)
      .set("authorization", await as("local:ht"))
      .send({ fieldGroups: ["profile", "rooms"], source: "phone", notes: "Called the hotel" })
      .expect(201);
    const items: { id: string; fieldGroup: string; status: string }[] = res.body.data.items;
    expect(items.map((v) => `${v.fieldGroup}/${v.status}`)).toEqual([
      "profile/verified",
      "rooms/verified",
    ]);
    const audits = await prisma.auditEvent.findMany({
      where: { entityType: "hotel_verification", entityId: { in: items.map((v) => v.id) } },
    });
    expect(audits).toHaveLength(2);
    expect((await queue()).rows).toEqual([]);
    const recorded = (await queue("all=true")).raw.filter((r) => items.some((v) => v.id === r.id));
    const ht = await prisma.user.findFirstOrThrow({ where: { identitySubject: "local:ht" } });
    expect(recorded.map((r) => r.verifiedByName)).toEqual([ht.name, ht.name]);
    expect(await catalogue("current")).toEqual(["E2E Queue current", "E2E Queue stale"]);
    const stored = await prisma.hotel.findUniqueOrThrow({ where: { id: hotel.stale } });
    expect(stored.lastVerifiedAt?.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });
});
