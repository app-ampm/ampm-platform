import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { FunctionOptions, WeddingFunction, WeddingPlaces } from "@ampm/core";

import {
  auditsOf,
  DAY,
  faultsOf,
  FORT,
  LAKE,
  NOBODY,
  startFunctions,
  type FunctionsSuite,
} from "./functions-suite.js";
import { WEDDINGS, YEAR, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WedFunctions";

/**
 * A wedding's functions (TW-34, TW-35): what one must have, and where and when it may be held (AC-07.5).
 */
describe("A wedding's functions (e2e)", () => {
  let suite: WeddingsSuite;
  let functions: FunctionsSuite;

  beforeAll(async () => {
    functions = await startFunctions(TAG);
    suite = functions.suite;
  });
  afterAll(() => suite.close());

  const type = (key: string) => functions.type(key);
  const venue = (slug: string) => functions.venue(slug);
  const sangeet = (extra?: object) => functions.sangeet(extra);
  const wedding = (name: string, extra?: object) => functions.wedding(name, extra);
  const add = (id: string, extra?: object) => functions.add(id, extra);
  const names = (id: string) => functions.names(id);
  const at: FunctionsSuite["at"] = (...request) => functions.at(...request);

  describe("making one", () => {
    it("needs only its kind, its name and its day, and begins planned with no venue", async () => {
      const id = await wedding("Bare");
      const made = await add(id);
      expect(made).toEqual({
        id: expect.any(String),
        type: { id: type("sangeet"), key: "sangeet", name: "Sangeet" },
        name: "Sangeet",
        functionDate: DAY,
        startTime: null,
        endTime: null,
        venueKind: "tbd",
        venue: null,
        guestEstimate: null,
        theme: null,
        dressCode: null,
        status: "planned",
        cancelledAt: null,
        readinessStatus: "not_started",
        logisticsNotes: null,
        internalNotes: null,
        updatedAt: expect.any(String),
      });
      const [event] = await auditsOf(suite, made.id);
      expect(event).toMatchObject({ action: "create", projectId: id });
    });

    it("takes a night past midnight as the clock says it, whatever this machine's own zone", async () => {
      const id = await wedding("Midnight");
      const made = await add(id, { startTime: "19:30", endTime: "01:00", guestEstimate: 220 });
      expect(made).toMatchObject({ functionDate: DAY, startTime: "19:30", endTime: "01:00" });
      const [row] = await suite.prisma.$queryRaw<{ day: string; from: string; to: string }[]>`
        SELECT function_date::text AS day, start_time::text AS "from", end_time::text AS "to"
        FROM functions WHERE id = ${made.id}::uuid`;
      expect(row).toEqual({ day: DAY, from: "19:30:00", to: "01:00:00" });
    });

    it("says what is wrong, on the field it is wrong on", async () => {
      const id = await wedding("Faults");
      const post = (extra: object) => at("local:pm", "post", id, "", sangeet(extra));
      expect(faultsOf(await post({ functionTypeId: NOBODY }))).toHaveProperty("functionTypeId");
      expect(faultsOf(await post({ startTime: "20:00", endTime: "20:00" }))).toHaveProperty(
        "endTime",
      );
      expect(faultsOf(await post({ endTime: "22:00" }))).toHaveProperty("endTime");
      expect(faultsOf(await post({ venueKind: "hotel_venue" }))).toHaveProperty("hotelVenueId");
      expect(faultsOf(await post({ guestEstimate: -1 }))).toHaveProperty("guestEstimate");
      expect((await post({ status: "confirmed" })).status).toBe(400);
      expect(await names(id)).toEqual([]);
    });

    it("lists them by day, then by the time they start, those with no time last", async () => {
      const id = await wedding("Order");
      await add(id, { name: "No time yet" });
      await add(id, { name: "Evening", startTime: "19:30" });
      await add(id, { name: "Morning", startTime: "10:00" });
      await add(id, { name: "Day before", functionDate: `${YEAR}-11-20`, startTime: "21:00" });
      expect(await names(id)).toEqual(["Day before", "Morning", "Evening", "No time yet"]);
    });
  });

  describe("where one is held (AC-07.5)", () => {
    it("is a venue of the wedding's own hotels, or one on its own list", async () => {
      const id = await wedding("Venue");
      const { id: hotelVenueId, name } = venue(LAKE);
      const made = await add(id, { venueKind: "hotel_venue", hotelVenueId });
      expect(made.venue).toMatchObject({ id: hotelVenueId, name, hotelName: expect.any(String) });

      const elsewhere = { venueKind: "hotel_venue", hotelVenueId: venue(FORT).id };
      expect(faultsOf(await at("local:pm", "patch", id, `/${made.id}`, elsewhere))).toHaveProperty(
        "hotelVenueId",
      );

      const other = await wedding("Venue of another");
      const lawn = await suite.call("local:pm", "post", `${WEDDINGS}/${other}/venues`, {
        name: "Their lawn",
      });
      const externalVenueId = (lawn.body.data as WeddingPlaces).venues[0]?.id;
      const theirs = { venueKind: "external_venue", externalVenueId };
      expect(faultsOf(await at("local:pm", "patch", id, `/${made.id}`, theirs))).toHaveProperty(
        "externalVenueId",
      );
    });

    it("changes whole: the kind takes its place along, and leaves the other behind", async () => {
      const id = await wedding("Swap");
      const lawn = await suite.call("local:pm", "post", `${WEDDINGS}/${id}/venues`, {
        name: "Ghat lawn",
        capacity: 300,
      });
      const externalVenueId = (lawn.body.data as WeddingPlaces).venues[0]?.id;
      const made = await add(id, { venueKind: "hotel_venue", hotelVenueId: venue(LAKE).id });
      const edit = (body: object) => at("local:pm", "patch", id, `/${made.id}`, body);

      const moved = await edit({ venueKind: "external_venue", externalVenueId });
      expect(moved.body.data.venue).toEqual({
        id: externalVenueId,
        name: "Ghat lawn",
        hotelName: null,
        capacity: 300,
      });
      const unsettled = await edit({ venueKind: "tbd" });
      expect(unsettled.body.data).toMatchObject({ venueKind: "tbd", venue: null });
      expect(faultsOf(await edit({ hotelVenueId: venue(LAKE).id }))).toHaveProperty("venueKind");
    });

    it("offers the kinds in use and only this wedding's places", async () => {
      const id = await wedding("Options");
      const res = await at("local:pm", "get", id, "/options");
      expect(res.status).toBe(200);
      const options = res.body.data as FunctionOptions;
      expect(options.types.map(({ key }) => key)).toContain("mehendi");
      expect(options.hotels.map(({ id: hotelId }) => hotelId)).toEqual([venue(LAKE).hotelId]);
      expect(options.hotels[0]?.venues.map(({ id: venueId }) => venueId)).toContain(venue(LAKE).id);
      expect(options.venues).toEqual([]);
    });

    it("holds its hotel and its venue on the wedding until it moves or is cancelled", async () => {
      const id = await wedding("Held");
      const places = await suite.call("local:pm", "get", `${WEDDINGS}/${id}/places`);
      const row = (places.body.data as WeddingPlaces).hotels[0]?.id;
      const takeOff = () =>
        suite.call("local:pm", "delete", `${WEDDINGS}/${id}/hotels/${row ?? NOBODY}`);
      const inHotel = { venueKind: "hotel_venue", hotelVenueId: venue(LAKE).id };
      const made = await add(id, inHotel);
      await add(id, { ...inHotel, name: "Haldi", functionDate: `${YEAR}-11-20` });

      const refused = await takeOff();
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toContain("Haldi and Sangeet are at");

      const [haldi] = (await at("local:pm", "get", id)).body.data.items as WeddingFunction[];
      await at("local:pm", "patch", id, `/${haldi?.id}`, { venueKind: "tbd" });
      expect((await takeOff()).body.error.message).toContain("Sangeet is at");
      await at("local:pm", "post", id, `/${made.id}/cancel`);
      expect((await takeOff()).status).toBe(200);
      // The cancelled one still says where it was to be.
      const kept = await at("local:pm", "get", id, `/${made.id}`);
      expect(kept.body.data.venue.name).toBe(venue(LAKE).name);
    });

    it("holds a venue outside the hotels the same way", async () => {
      const id = await wedding("Held lawn");
      const path = `${WEDDINGS}/${id}/venues`;
      const lawn = await suite.call("local:pm", "post", path, { name: "Lawn" });
      const externalVenueId = (lawn.body.data as WeddingPlaces).venues[0]?.id;
      const made = await add(id, { venueKind: "external_venue", externalVenueId });
      const takeOff = () => suite.call("local:pm", "delete", `${path}/${externalVenueId}`);
      expect((await takeOff()).status).toBe(409);
      expect((await at("local:pm", "delete", id, `/${made.id}`)).body.data.items).toEqual([]);
      expect((await takeOff()).status).toBe(200);
    });

    it("never leaves a function in a hotel that is taken off at the same moment", async () => {
      const id = await wedding("Race");
      const places = await suite.call("local:pm", "get", `${WEDDINGS}/${id}/places`);
      const row = (places.body.data as WeddingPlaces).hotels[0]?.id;
      const inHotel = { venueKind: "hotel_venue", hotelVenueId: venue(LAKE).id };
      const [added, taken] = await Promise.all([
        at("local:pm", "post", id, "", sangeet(inHotel)),
        suite.call("local:admin", "delete", `${WEDDINGS}/${id}/hotels/${row}`),
      ]);
      // One of the two goes first, and the other is refused for it.
      expect([
        [201, 409],
        [400, 200],
      ]).toContainEqual([added.status, taken.status]);
    });
  });

  describe("the wedding's days", () => {
    const setDays = (id: string, body: object) =>
      suite.call("local:pm", "patch", `${WEDDINGS}/${id}`, body);

    it("hold every function once they are settled, and none while they are tentative", async () => {
      const id = await wedding("Days");
      const early = await add(id, { name: "Mata ki chowki", functionDate: `${YEAR}-11-12` });
      const settled = await setDays(id, { datesTentative: false });
      expect(faultsOf(settled)).toEqual({
        dateFrom: `Mata ki chowki is on 12 November ${YEAR}. Move it first, or keep the dates tentative.`,
      });
      await at("local:pm", "patch", id, `/${early.id}`, { functionDate: `${YEAR}-11-20` });
      expect((await setDays(id, { datesTentative: false })).status).toBe(200);

      const late = sangeet({ functionDate: `${YEAR}-11-23` });
      expect(faultsOf(await at("local:pm", "post", id, "", late)).functionDate).toContain(
        `20 to 22 November ${YEAR}`,
      );
      expect(faultsOf(await setDays(id, { dateFrom: `${YEAR}-11-21` }))).toHaveProperty("dateFrom");
      const before = await suite.prisma.weddingProject.findUniqueOrThrow({ where: { id } });
      expect(before.dateFrom.toISOString().slice(0, 10)).toBe(`${YEAR}-11-20`);
    });

    it("may leave out one that is cancelled", async () => {
      const id = await wedding("Days cancelled", { datesTentative: false });
      const first = await add(id, { functionDate: `${YEAR}-11-20` });
      await at("local:pm", "post", id, `/${first.id}/cancel`);
      expect((await setDays(id, { dateFrom: `${YEAR}-11-21` })).status).toBe(200);
    });
  });
});
