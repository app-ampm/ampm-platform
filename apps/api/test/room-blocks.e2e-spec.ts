import { addDays, indiaDay, type RoomBlock, type RoomBlockCreateInput } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RoomReleaseReminders } from "../src/modules/rooms/room-release-reminders.service.js";
import { FORT, LAKE, NOBODY } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const HT = "local:ht";
const FA = "local:fa";
const DAY_MS = 24 * 60 * 60 * 1000;
const inr = (rupees: number) => ({ minor: rupees * 100, currency: "INR" as const });

/** The rooms a wedding's hotels hold for it (TW-55, Q19, D-382), and AMPM's own rate apart from them (A-4). */
describe("Rooms held at a hotel (e2e)", () => {
  let guests: GuestsSuite;
  let id: string;
  let hospitality: Login;
  let creative: Login;
  let lake: string;
  let suite: string;
  let fort: string;
  let elsewhere: string;

  const at = (
    subject: string,
    method: "get" | "post" | "patch" | "put",
    path = "",
    body?: object,
    projectId = id,
  ) => guests.suite.call(subject, method, `${WEDDINGS}/${projectId}/room-blocks${path}`, body);
  const rooms = (extra: Partial<RoomBlockCreateInput> = {}): RoomBlockCreateInput => ({
    categoryId: suite,
    checkIn: `${YEAR}-02-11`,
    checkOut: `${YEAR}-02-14`,
    rooms: 20,
    status: "held",
    releaseBy: null,
    familyRate: null,
    notes: null,
    ...extra,
  });
  const hold = async (extra?: Partial<RoomBlockCreateInput>, subject = PM): Promise<RoomBlock> => {
    const before = await blocks();
    const res = await at(subject, "post", "", rooms(extra));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const known = before.map((block) => block.id);
    const made = res.body.data.blocks.find((block: RoomBlock) => !known.includes(block.id));
    if (!made) throw new Error("nothing is held");
    return made;
  };
  const blocks = async (): Promise<RoomBlock[]> => (await at(PM, "get")).body.data.blocks;
  const refusals = (res: { body: { error?: { details?: { path: string }[] } } }) =>
    (res.body.error?.details ?? []).map(({ path }) => path);

  beforeAll(async () => {
    guests = await startGuests("E2E-Rooms");
    const { prisma } = guests.suite;
    const hotel = (slug: string) =>
      prisma.hotel.findFirstOrThrow({
        where: { slug },
        select: { id: true, rooms: { orderBy: { name: "asc" }, select: { id: true } } },
      });
    const [main, other] = await Promise.all([hotel(LAKE), hotel(FORT)]);
    lake = main.id;
    suite = main.rooms[0]?.id ?? "";
    fort = other.id;
    elsewhere = other.rooms[0]?.id ?? "";
    id = await guests.guestWedding("Rooms");
    hospitality = await guests.suite.staff("rooms-hl", "hospitality", id);
    creative = await guests.suite.staff("rooms-cd", "creative", id);
  });
  afterAll(async () => guests.suite.close());

  it("are held by kind and nights, beside the kinds its hotels have", async () => {
    const block = await hold({ familyRate: inr(11_000), notes: " Ground floor for grandparents " });
    expect(block).toMatchObject({
      hotelId: lake,
      category: { id: suite, name: expect.any(String), sleeps: expect.any(Number) },
      checkIn: `${YEAR}-02-11`,
      checkOut: `${YEAR}-02-14`,
      rooms: 20,
      roomsGivenBack: 0,
      status: "held",
      release: null,
      familyRate: inr(11_000),
      notes: "Ground floor for grandparents",
    });
    const { hotels } = (await at(PM, "get")).body.data;
    expect(hotels).toHaveLength(1);
    expect(hotels[0].kinds.map((kind: { id: string }) => kind.id)).toContain(suite);
  });

  it("change part by part: the hotel signs, some go back, and none are left to give back", async () => {
    const releaseBy = addDays(indiaDay(new Date()), 30);
    const block = await hold({ releaseBy });
    expect(block.release).toEqual({ by: releaseBy, standing: "later" });
    const change = async (body: object): Promise<RoomBlock | undefined> => {
      const res = await at(HT, "patch", `/${block.id}`, body);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data.blocks.find((each: RoomBlock) => each.id === block.id);
    };
    expect(await change({ status: "contracted", roomsGivenBack: 5 })).toMatchObject({
      status: "contracted",
      rooms: 20,
      roomsGivenBack: 5,
      checkIn: `${YEAR}-02-11`,
    });
    const soon = addDays(indiaDay(new Date()), 7);
    expect((await change({ releaseBy: soon }))?.release).toEqual({ by: soon, standing: "soon" });
    // Nothing is left to go back, so no day matters any more.
    expect(await change({ roomsGivenBack: 20 })).toMatchObject({ release: null });
  });

  it("are refused where they make no sense, on the field that is wrong", async () => {
    const wrong = async (extra: Partial<RoomBlockCreateInput>) => {
      const res = await at(PM, "post", "", rooms(extra));
      expect(res.status).toBe(400);
      return refusals(res);
    };
    expect(await wrong({ checkOut: `${YEAR}-02-11` })).toEqual(["checkOut"]);
    expect(await wrong({ checkOut: `${YEAR}-06-11` })).toEqual(["checkOut"]);
    expect(await wrong({ releaseBy: `${YEAR}-02-12` })).toEqual(["releaseBy"]);
    expect(await wrong({ rooms: 0 })).toEqual(["rooms"]);
    // A kind of room of a hotel the wedding is not at, and one nobody has.
    expect(await wrong({ categoryId: elsewhere })).toEqual(["categoryId"]);
    expect(await wrong({ categoryId: NOBODY })).toEqual(["categoryId"]);
    const block = await hold({ rooms: 3 });
    const tooMany = await at(PM, "patch", `/${block.id}`, { roomsGivenBack: 4 });
    expect(tooMany.status).toBe(400);
    expect(refusals(tooMany)).toEqual(["roomsGivenBack"]);
    expect((await at(PM, "patch", `/${block.id}`, {})).status).toBe(400);
    expect((await at(PM, "patch", `/${NOBODY}`, { rooms: 4 })).status).toBe(404);
  });

  it("AC-36.1: never carry what AMPM pays, which only some read and fewer set", async () => {
    const block = await hold({ familyRate: inr(12_000) });
    const path = `/${block.id}/our-rate`;
    const set = await at(HT, "put", path, { ourRate: inr(9_500) });
    expect(set.status).toBe(200);
    expect(set.body.data.items).toContainEqual({ blockId: block.id, ourRate: inr(9_500) });
    for (const subject of [PM, HT, FA, hospitality.subject, guests.rsvp.subject]) {
      const res = await at(subject, "get");
      expect(res.status, subject).toBe(200);
      expect(JSON.stringify(res.body), subject).not.toMatch(/950000|ourRate|internal/i);
    }
    for (const subject of [PM, FA]) {
      expect((await at(subject, "get", "/our-rates")).status, subject).toBe(200);
      expect((await at(subject, "put", path, { ourRate: null })).status, subject).toBe(403);
    }
    for (const { subject } of [hospitality, guests.rsvp]) {
      expect((await at(subject, "get", "/our-rates")).status).toBe(403);
      expect((await at(subject, "put", path, { ourRate: null })).status).toBe(403);
    }
    expect((await at(creative.subject, "get", "/our-rates")).status).toBe(404);
    const gone = await at(HT, "put", path, { ourRate: null });
    expect(gone.body.data.items).not.toContainEqual(expect.objectContaining({ blockId: block.id }));
    const written = await guests.suite.prisma.auditEvent.count({
      where: { entityType: "room_block", entityId: block.id, projectId: id },
    });
    expect(written).toBe(3);
  });

  it("are changed by the Hotel team, the Project Manager and the Super Admin alone", async () => {
    const block = await hold({}, HT);
    for (const { subject } of [hospitality, guests.rsvp]) {
      expect((await at(subject, "post", "", rooms())).status).toBe(403);
      expect((await at(subject, "patch", `/${block.id}`, { rooms: 2 })).status).toBe(403);
    }
    expect((await at(creative.subject, "get")).status).toBe(404);
    expect((await at(creative.subject, "post", "", rooms())).status).toBe(404);
    const other = await guests.wedding("Rooms elsewhere");
    expect((await at(hospitality.subject, "get", "", undefined, other)).status).toBe(404);
    // Rooms of one wedding are not reached through another.
    const across = await at(PM, "patch", `/${block.id}`, { rooms: 2 }, other);
    expect(across.status).toBe(404);
  });

  it("keep their hotel on the wedding until they are given back", async () => {
    const wedding = await guests.wedding("Rooms kept");
    const places = `${WEDDINGS}/${wedding}/hotels`;
    const put = await guests.suite.call(PM, "post", places, { hotelId: fort, role: "overflow" });
    const place = put.body.data.hotels.find(
      (each: { hotel: { id: string } }) => each.hotel.id === fort,
    );
    const made = await at(PM, "post", "", rooms({ categoryId: elsewhere, rooms: 2 }), wedding);
    const [block] = made.body.data.blocks;
    const refused = await guests.suite.call(PM, "delete", `${places}/${place.id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toContain("holds 2 rooms for this wedding");
    await at(PM, "patch", `/${block.id}`, { roomsGivenBack: 2 }, wedding);
    expect((await guests.suite.call(PM, "delete", `${places}/${place.id}`)).status).toBe(200);
  });

  it("are the team's to give back in time: it hears once, as many days before as the setting says", async () => {
    const { prisma, app } = guests.suite;
    const lead = await guests.suite.userId(PM);
    const wedding = await guests.wedding("Rooms due");
    const by = (days: number) => addDays(indiaDay(new Date()), days);
    for (const releaseBy of [by(10), by(12)]) {
      await at(PM, "post", "", rooms({ releaseBy }), wedding);
    }
    // One that is only asked for is not AMPM's to give back.
    await at(PM, "post", "", rooms({ releaseBy: by(2), status: "requested" }), wedding);
    const run = (days: number) =>
      app.get(RoomReleaseReminders).run(new Date(Date.now() + days * DAY_MS));
    const heard = (recipientId: string) =>
      prisma.notification.count({
        where: {
          recipientId,
          entityId: wedding,
          templateKey: "rooms.release_near",
          channel: "in_app",
        },
      });
    await run(2);
    expect(await heard(lead)).toBe(0);
    await run(3);
    await run(3);
    expect(await heard(lead)).toBe(1);
    expect(await heard(await guests.suite.userId(HT))).toBe(1);
    await run(5);
    expect(await heard(lead)).toBe(2);
    // Another day to give them back by is told of again.
    const first = (await at(PM, "get", "", undefined, wedding)).body.data.blocks.find(
      (block: RoomBlock) => block.release?.by === by(10),
    );
    await at(PM, "patch", `/${first.id}`, { releaseBy: by(20) }, wedding);
    await run(14);
    expect(await heard(lead)).toBe(3);
  });
});
