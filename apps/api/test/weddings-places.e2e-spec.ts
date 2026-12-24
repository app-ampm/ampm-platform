import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { WeddingPlaces } from "@ampm/core";

import { startWeddings, WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WedPlaces";
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
const NOBODY = "0192f3a0-7d3e-7b1a-9c2f-0000000000ff";
const LAKE = "lake-pavilion-udaipur";
const FORT = "rose-fort-jaipur";
const RETREAT = "aravalli-retreat-udaipur";

/**
 * Where a wedding happens (TW-33, D-311): its hotels with one main one at most, the venues outside them,
 * who reads whose contacts, and the hotels its family reaches with no plan (AC-06.7).
 */
describe("A wedding's hotels and venues (e2e)", () => {
  let suite: WeddingsSuite;
  const hotels = new Map<string, { id: string; name: string; destinationId: string }>();
  let logistics: Login;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    const select = { id: true, name: true, slug: true, destinationId: true } as const;
    const where = { slug: { in: [LAKE, FORT, RETREAT] } };
    for (const row of await suite.prisma.hotel.findMany({ where, select })) {
      hotels.set(row.slug, row);
    }
    const contact = { hotelId: hotel(LAKE).id, phone: "+911412345678" };
    await suite.prisma.hotelContact.createMany({
      data: [
        { ...contact, name: `${TAG} Banquets` },
        { ...contact, name: `${TAG} Sales desk`, isPrimary: true },
      ],
    });
    logistics = await suite.staff("logistics", "hospitality");
  });
  afterAll(async () => {
    await suite.prisma.hotelContact.deleteMany({ where: { name: { startsWith: TAG } } });
    await suite.close();
  });

  function hotel(slug: string) {
    const found = hotels.get(slug);
    if (!found) throw new Error(`${slug} is not seeded`);
    return found;
  }

  async function wedding(name: string, extra: object = {}): Promise<string> {
    const body = await suite.minimal(name, { link: NOTHING, ...extra });
    const res = await suite.call("local:admin", "post", WEDDINGS, body);
    expect(res.status).toBe(201);
    return res.body.data.projectId as string;
  }

  type Method = Parameters<WeddingsSuite["call"]>[1];
  const at = (subject: string, method: Method, id: string, path: string, body?: object) =>
    suite.call(subject, method, `${WEDDINGS}/${id}/${path}`, body);

  async function places(id: string, subject = "local:admin"): Promise<WeddingPlaces> {
    const res = await at(subject, "get", id, "places");
    expect(res.status).toBe(200);
    return res.body.data as WeddingPlaces;
  }
  const add = (id: string, slug: string, role: string, subject = "local:pm") =>
    at(subject, "post", id, "hotels", { hotelId: hotel(slug).id, role });

  /** Each hotel's role, by its name, in the order the list has them. */
  const roles = ({ hotels: rows }: WeddingPlaces) => rows.map((row) => [row.hotel.name, row.role]);
  const placeId = (list: WeddingPlaces, slug: string) =>
    list.hotels.find((row) => row.hotel.id === hotel(slug).id)?.id ?? NOBODY;
  const pointer = (id: string) =>
    suite.prisma.weddingProject.findUniqueOrThrow({
      where: { id },
      select: { primaryHotelId: true, destinationId: true },
    });

  it("begins with the hotel the wedding was created with, or with none", async () => {
    const id = await wedding("Created", { primaryHotelId: hotel(LAKE).id });
    expect(roles(await places(id))).toEqual([[hotel(LAKE).name, "primary"]]);
    // It is where its hotel is, unless it was given a place of its own.
    expect(await pointer(id)).toMatchObject({ destinationId: hotel(LAKE).destinationId });
    const elsewhere = { primaryHotelId: hotel(LAKE).id, destinationId: hotel(FORT).destinationId };
    expect(await pointer(await wedding("Elsewhere", elsewhere))).toMatchObject(elsewhere);
    expect(await places(await wedding("Bare"))).toEqual({ hotels: [], venues: [] });
  });

  it("keeps one main hotel, and the wedding's own word on it in step", async () => {
    const id = await wedding("Main");
    const first = await add(id, LAKE, "primary");
    expect(first.status).toBe(201);
    // The first main hotel says where the wedding is; the next one changes that for nobody.
    expect(await pointer(id)).toEqual({
      primaryHotelId: hotel(LAKE).id,
      destinationId: hotel(LAKE).destinationId,
    });

    const second = await add(id, FORT, "primary");
    expect(roles(second.body.data)).toEqual([
      [hotel(FORT).name, "primary"],
      [hotel(LAKE).name, "overflow"],
    ]);
    expect(await pointer(id)).toEqual({
      primaryHotelId: hotel(FORT).id,
      destinationId: hotel(LAKE).destinationId,
    });

    const lake = placeId(second.body.data, LAKE);
    const back = await at("local:pm", "patch", id, `hotels/${lake}`, { role: "primary" });
    expect(back.status).toBe(200);
    expect(roles(back.body.data)[0]).toEqual([hotel(LAKE).name, "primary"]);

    const none = await at("local:pm", "patch", id, `hotels/${lake}`, { role: "venue_only" });
    expect(roles(none.body.data)).toEqual([
      [hotel(FORT).name, "overflow"],
      [hotel(LAKE).name, "venue_only"],
    ]);
    expect((await pointer(id)).primaryHotelId).toBeNull();
  });

  it("leaves one main hotel when two people choose one at the same moment", async () => {
    const id = await wedding("Together");
    const both = await Promise.all([
      add(id, LAKE, "primary", "local:pm"),
      add(id, FORT, "primary", "local:ht"),
    ]);
    expect(both.map(({ status }) => status)).toEqual([201, 201]);
    const [main, ...others] = (await places(id)).hotels;
    expect([main?.role, ...others.map(({ role }) => role)]).toEqual(["primary", "overflow"]);
    expect((await pointer(id)).primaryHotelId).toBe(main?.hotel.id);
  });

  it("takes a hotel off, and puts it back as it is then given", async () => {
    const id = await wedding("Off", { primaryHotelId: hotel(LAKE).id });
    const lake = placeId(await places(id), LAKE);
    const noted = await at("local:pm", "patch", id, `hotels/${lake}`, { notes: "Hold 40 rooms" });
    expect(noted.body.data.hotels[0].notes).toBe("Hold 40 rooms");
    expect((await add(id, LAKE, "overflow")).status).toBe(409);

    const off = await at("local:pm", "delete", id, `hotels/${lake}`);
    expect(off.body.data).toEqual({ hotels: [], venues: [] });
    expect((await pointer(id)).primaryHotelId).toBeNull();
    expect((await at("local:pm", "delete", id, `hotels/${lake}`)).status).toBe(404);

    const again = await add(id, LAKE, "venue_only");
    expect(again.body.data.hotels[0]).toMatchObject({ role: "venue_only", notes: null });
    const actions = await suite.prisma.auditEvent.findMany({
      where: { projectId: id, entityType: "project_hotel" },
      orderBy: { occurredAt: "asc" },
      select: { action: true },
    });
    expect(actions.map(({ action }) => action)).toEqual(["update", "delete", "create"]);
  });

  it("keeps a venue outside the hotels, with its contact's phone in full and out of the audit", async () => {
    const id = await wedding("Venue");
    const body = {
      name: "Shree Temple Lawn",
      capacity: 400,
      contactName: "Trust office",
      contactPhone: "0141-234 5678",
    };
    const made = await at("local:pm", "post", id, "venues", body);
    expect(made.status).toBe(201);
    expect(made.body.data.venues).toEqual([
      {
        id: expect.any(String),
        name: "Shree Temple Lawn",
        address: null,
        capacity: 400,
        notes: null,
        contact: { name: "Trust office", phone: "+911412345678" },
      },
    ]);
    const venue = made.body.data.venues[0].id as string;
    const refused = await at("local:pm", "patch", id, `venues/${venue}`, {
      contactPhone: "ext 12",
    });
    expect(refused.status).toBe(400);
    expect(refused.body.error.details[0].path).toBe("contactPhone");

    const cleared = { contactName: null, contactPhone: "" };
    const edited = await at("local:pm", "patch", id, `venues/${venue}`, cleared);
    expect(edited.body.data.venues[0].contact).toBeNull();
    const events = await suite.prisma.auditEvent.findMany({
      where: { projectId: id, entityType: "external_venue" },
      orderBy: { occurredAt: "asc" },
      select: { afterJson: true },
    });
    expect(events).toHaveLength(2);
    expect(JSON.stringify(events)).not.toContain("2345678");
    expect((await at("local:pm", "delete", id, `venues/${venue}`)).body.data.venues).toEqual([]);
    expect((await at("local:pm", "patch", id, `venues/${venue}`, { name: "x" })).status).toBe(404);
  });

  it("opens the contacts to those who ring them, on their own weddings only", async () => {
    const id = await wedding("Contacts", { primaryHotelId: hotel(LAKE).id });
    await at("local:pm", "post", id, "venues", { name: "Lawn", contactName: "Office" });
    const reads = async (subject: string) => {
      const list = await places(id, subject);
      return {
        hotel: list.hotels[0]?.contacts?.map(({ name }) => name),
        venue: list.venues[0]?.contact?.name,
      };
    };
    const everything = {
      hotel: [`${TAG} Sales desk`, `${TAG} Banquets`], // the main contact first
      venue: "Office",
    };
    expect(await reads("local:pm")).toEqual(everything);
    expect(await reads("local:ht")).toEqual(everything);

    // Hospitality: nothing of a wedding they are not on, everything of one they are.
    expect((await at(logistics.subject, "get", id, "places")).status).toBe(404);
    const team = { userId: logistics.userId };
    expect((await at("local:pm", "post", id, "team", team)).status).toBe(201);
    expect(await reads(logistics.subject)).toEqual(everything);

    // The creative reads the places, and no key of a contact at all.
    const creative = { userId: await suite.userId("local:cd") };
    expect((await at("local:pm", "post", id, "team", creative)).status).toBe(201);
    const seen = await places(id, "local:cd");
    expect(seen.hotels[0]).not.toHaveProperty("contacts");
    expect(seen.venues[0]).not.toHaveProperty("contact");
  });

  it("gives each role what the matrix gives it, and no more", async () => {
    const id = await wedding("Rights", { primaryHotelId: hotel(LAKE).id });
    const lake = placeId(await places(id), LAKE);
    const lawn = await at("local:ht", "post", id, "venues", { name: "Lawn" });
    const venue = lawn.body.data.venues[0].id as string;
    for (const role of ["local:sm", "local:fa"]) {
      expect((await at(role, "get", id, "places")).status, role).toBe(404);
      expect((await add(id, FORT, "overflow", role)).status, role).toBe(404);
    }
    await at("local:pm", "post", id, "team", { userId: logistics.userId });
    const hospitality = (method: Method, path: string, body?: object) =>
      at(logistics.subject, method, id, path, body);
    expect((await hospitality("patch", `venues/${venue}`, { notes: "Gate 2" })).status).toBe(200);
    expect((await hospitality("patch", `hotels/${lake}`, { role: "overflow" })).status).toBe(403);
    expect((await hospitality("delete", `hotels/${lake}`)).status).toBe(403);
    expect((await hospitality("delete", `venues/${venue}`)).status).toBe(403);
    expect((await hospitality("post", "venues", { name: "Mine" })).status).toBe(403);
  });

  it("refuses a hotel that is not there, another wedding's place, and any change once it is closed", async () => {
    const id = await wedding("Closed", { primaryHotelId: hotel(LAKE).id });
    const lake = placeId(await places(id), LAKE);
    const other = await wedding("Other");
    expect((await at("local:pm", "patch", other, `hotels/${lake}`, { notes: "x" })).status).toBe(
      404,
    );
    const unknown = { hotelId: NOBODY, role: "primary" };
    expect((await at("local:pm", "post", id, "hotels", unknown)).status).toBe(400);
    // A hotel is changed here, never on the wedding's own form.
    const form = { primaryHotelId: null };
    expect((await suite.call("local:pm", "patch", `${WEDDINGS}/${id}`, form)).status).toBe(400);

    await suite.prisma.weddingProject.update({ where: { id }, data: { status: "closed" } });
    expect((await add(id, FORT, "overflow")).status).toBe(409);
    expect((await at("local:pm", "delete", id, `hotels/${lake}`)).status).toBe(409);
    expect((await at("local:pm", "post", id, "venues", { name: "Late" })).status).toBe(409);
    expect((await places(id, "local:pm")).hotels).toHaveLength(1);
    await suite.switchTo(false);
    expect((await at("local:pm", "get", id, "places")).status).toBe(404);
    await suite.switchTo(true);
  });

  describe("what its family reaches with no plan (AC-06.7)", () => {
    const searchOf = async (subject: string) => {
      const res = await suite.call(subject, "get", "/hotels");
      expect(res.status).toBe(200);
      return (res.body.data.items as { id: string }[]).map((item) => item.id);
    };
    const open = async (subject: string, slug: string) =>
      (await suite.call(subject, "get", `/hotels/${hotel(slug).id}`)).status;
    /** `/me` keeps what a person may do for five minutes; their wedding's hotels are read at once. */
    const setStatus = (id: string, data: object) =>
      suite.prisma.weddingProject.update({ where: { id }, data });

    it("is their wedding's hotels, in any role, and never another's or the catalogue", async () => {
      const id = await wedding("Family", { primaryHotelId: hotel(LAKE).id });
      const theirs = await wedding("Neighbour", { primaryHotelId: hotel(RETREAT).id });
      const bride = await suite.family("bride", id);
      expect(await searchOf(bride.subject)).toEqual([hotel(LAKE).id]);
      expect(await open(bride.subject, LAKE)).toBe(200);
      expect(await open(bride.subject, FORT)).toBe(404);
      expect(await open(bride.subject, RETREAT)).toBe(404);

      // A hotel put on, or taken off, is theirs or gone on their next request.
      const list = (await add(id, FORT, "venue_only")).body.data as WeddingPlaces;
      expect(await open(bride.subject, FORT)).toBe(200);
      await at("local:pm", "delete", id, `hotels/${placeId(list, FORT)}`);
      expect(await open(bride.subject, FORT)).toBe(404);

      // The places the team keeps are not theirs to read, notes and contacts least of all.
      expect((await at(bride.subject, "get", id, "places")).status).toBe(404);
      const page = await suite.call(bride.subject, "get", `/hotels/${hotel(LAKE).id}`);
      expect(JSON.stringify(page.body)).not.toContain(TAG);

      const neighbour = await suite.family("neighbour", theirs);
      expect(await searchOf(neighbour.subject)).toEqual([hotel(RETREAT).id]);
    });

    it("stays while the wedding is on hold and to its last open day, then goes", async () => {
      const id = await wedding("Window", { primaryHotelId: hotel(LAKE).id });
      const second = await wedding("Second", { primaryHotelId: hotel(FORT).id });
      const groom = await suite.family("groom", id, second);
      expect((await searchOf(groom.subject)).sort()).toEqual(
        [hotel(LAKE).id, hotel(FORT).id].sort(),
      );
      const held = { status: "on_hold", onHoldReason: "Dates", statusBeforeHold: "setup" };
      await setStatus(id, held);
      expect(await open(groom.subject, LAKE)).toBe(200);

      const over = { status: "closed", onHoldReason: null, statusBeforeHold: null } as const;
      await setStatus(id, { ...over, clientAccessUntil: new Date(Date.now() + 60_000) });
      expect(await open(groom.subject, LAKE)).toBe(200);
      await setStatus(id, { clientAccessUntil: new Date(Date.now() - 1000) });
      expect(await open(groom.subject, LAKE)).toBe(404);
      expect(await searchOf(groom.subject)).toEqual([hotel(FORT).id]);
    });
  });
});
