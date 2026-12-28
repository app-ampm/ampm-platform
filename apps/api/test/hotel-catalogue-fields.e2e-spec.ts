import { HOTEL_CATALOGUE_KEYS } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { HotelsService } from "../src/modules/hotels/hotels.service.js";
import { fakeEntitlements, fakePrincipal } from "./discovery-principals.js";
import { ROOMY_DEMO, setDemoLimits } from "./demo-limits.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Every fixture's web address and destination carries this prefix, so the suite cleans up after itself. */
const PREFIX = "e2e-catalogue-";
const INTERNAL = {
  nameAliases: ["E2E Catalogue Annexe"],
  weddingBuyoutPolicy: "depends",
  minRoomsWithoutBuyout: 40,
  minNights: 2,
  parallelFunctions: "not_allowed",
  bookingNotes: "Synthetic booking note",
} as const;
const LOCATION = {
  parentGroup: "Synthetic Hospitality Group",
  locality: "Synthetic Ghat",
  city: "Udaipur",
  state: "Rajasthan",
  postalCode: "313001",
  mapsUrl: "https://maps.app.goo.gl/SyntheticPin01",
  airportName: "Synthetic Airport",
  airportDistanceKm: 22.5,
  airportDriveMinutes: 40,
  cuisines: ["Indian", "Other"],
  servesAlcohol: true,
} as const;
const RESTRICTED = ["internalRating", "internalNotes", "contacts"] as const;
/** What no client or demo hotel view carries: the INTERNAL D-178 fields and the coordinates (decision 12). */
const CLIENT_HIDDEN = [...Object.keys(INTERNAL), "latitude", "longitude", ...RESTRICTED];

/**
 * The D-178 hotel fields end to end (Module C; plan §6.2). Staff write and read them round trip, decimals
 * as numbers and lists as lists; a PIN must fit an Indian destination and a cuisine must be configured;
 * Creative and Finance read the INTERNAL name variants and booking terms with the rest of the profile, never
 * the RESTRICTED notes. Since Slice 12 the client and demo hotel detail carries the CLIENT ones (access,
 * food, the Maps link, the parent group), while no client view carries the INTERNAL ones or the
 * coordinates, and the list stays lean.
 */
describe("Hotel catalogue fields (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let admin = "";
  let destinationId = "";
  let hotelId = "";

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({ where: { slug: { startsWith: PREFIX } } });
    const destinations = await prisma.destination.findMany({
      where: { slug: { startsWith: PREFIX } },
    });
    const ids = [...hotels, ...destinations].map((row) => row.id);
    await removeAuditEvents(prisma, { where: { entityId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  const http = () => request(app.getHttpServer());
  const detail = async (subject: string): Promise<Record<string, unknown>> => {
    const res = await http()
      .get(`/hotels-admin/hotels/${hotelId}`)
      .set("Authorization", `Bearer ${await mint(subject)}`)
      .expect(200);
    return res.body.data;
  };
  const patch = (body: object) =>
    http().patch(`/hotels-admin/hotels/${hotelId}`).set("Authorization", admin).send(body);

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    // The suite puts hotels in the demo beyond the seeded set: raise its limits meanwhile (D-207).
    await setDemoLimits(app, ROOMY_DEMO);
    prisma = app.get(PrismaService);
    await removeFixtures();
    admin = `Bearer ${await mint("local:admin")}`;
    const destination = await http()
      .post("/hotels-admin/destinations")
      .set("Authorization", admin)
      .send({ name: "E2E Catalogue Lakes", slug: `${PREFIX}lakes` })
      .expect(201);
    destinationId = destination.body.data.id;
  });

  afterAll(async () => {
    await removeFixtures();
    await setDemoLimits(app, null);
    await app.close();
  });

  it("creates a hotel with the new fields and reads them back as written", async () => {
    const res = await http()
      .post("/hotels-admin/hotels")
      .set("Authorization", admin)
      .send({
        destinationId,
        name: "E2E Catalogue Hotel",
        slug: `${PREFIX}hotel`,
        status: "active",
        internalNotes: "Synthetic internal note",
        ...LOCATION,
        ...INTERNAL,
        cuisines: ["indian", "other"],
      })
      .expect(201);
    hotelId = res.body.data.id;
    expect(res.body.data).toMatchObject({ ...LOCATION, ...INTERNAL, railwayDistanceKm: null });
  });

  it("round-trips a PATCH: coordinates and distances at their scale, the event space's m² derived, a null clearing a field", async () => {
    const res = await patch({
      latitude: 24.576123,
      longitude: 73.683456,
      cityCentreDistanceKm: 3.5,
      totalEventSpaceSqft: 12000,
      isPureVegetarian: false,
      bookingNotes: null,
    }).expect(200);
    expect(res.body.data).toMatchObject({
      latitude: 24.576123,
      longitude: 73.683456,
      cityCentreDistanceKm: 3.5,
      totalEventSpaceSqft: 12000,
      totalEventSpaceSqm: 1115, // round(12,000 sq ft × 0.09290304), the units rule (D-178)
      isPureVegetarian: false,
      bookingNotes: null,
      minNights: 2,
      city: "Udaipur",
    });
    expect(await detail("local:admin")).toMatchObject({
      bookingNotes: null,
      cityCentreDistanceKm: 3.5,
    });
  });

  it("refuses a PIN that breaks the India rule, an unknown cuisine and a non-Maps link, naming each", async () => {
    const pin = await patch({ postalCode: "013001" }).expect(400);
    expect(pin.body.error.details).toEqual([{ path: "postalCode", message: expect.any(String) }]);
    const cuisine = await patch({ cuisines: ["Indian", "Martian"] }).expect(400);
    expect(cuisine.body.error.details).toEqual([
      { path: "cuisines.1", message: expect.any(String) },
    ]);
    const maps = await patch({ mapsUrl: "https://www.google.com.evil.example/maps/x" }).expect(400);
    expect(maps.body.error.details).toEqual([expect.objectContaining({ path: "mapsUrl" })]);
    expect(await detail("local:admin")).toMatchObject({
      postalCode: "313001",
      cuisines: ["Indian", "Other"],
    });
  });

  it("takes a PIN as typed on a destination outside India, spaces removed", async () => {
    const abroad = await http()
      .post("/hotels-admin/destinations")
      .set("Authorization", admin)
      .send({ name: "E2E Catalogue Abroad", slug: `${PREFIX}abroad`, country: "Portugal" })
      .expect(201);
    const res = await patch({ destinationId: abroad.body.data.id, postalCode: "1100 148" }).expect(
      200,
    );
    expect(res.body.data).toMatchObject({
      destinationId: abroad.body.data.id,
      postalCode: "1100148",
    });
    await patch({ destinationId, postalCode: "313001" }).expect(200);
  });

  it("gives Creative and Finance the INTERNAL name variants and booking terms, never the notes", async () => {
    for (const subject of ["local:cd", "local:fa"]) {
      const hotel = await detail(subject);
      expect(hotel).toMatchObject({ ...INTERNAL, bookingNotes: null, mapsUrl: LOCATION.mapsUrl });
      for (const field of RESTRICTED) expect(hotel).not.toHaveProperty(field);
    }
  });

  it("serves the staff editor the configured cuisines and the label for anything else", async () => {
    const res = await http()
      .get("/hotels-admin/cuisine-options")
      .set("Authorization", `Bearer ${await mint("local:fa")}`)
      .expect(200);
    expect(res.body.data).toMatchObject({
      options: expect.arrayContaining(["Indian"]),
      other: "Other",
    });
  });

  it("shows the client fields on the client detail, and keeps the internal ones and coordinates off, a demo's too", async () => {
    await patch({ demoVisible: true }).expect(200);
    const hotels = app.get(HotelsService);
    const principals = [
      fakePrincipal("client", fakeEntitlements("all_hotels", false)),
      fakePrincipal("demo", fakeEntitlements("demo_hotels", true)),
    ];
    for (const principal of principals) {
      const detail = await hotels.get(principal, hotelId);
      const { items } = await hotels.list(principal, { destinationId, limit: 50 });
      expect(detail.name).toBe("E2E Catalogue Hotel");
      expect(items.map((item) => item.id)).toEqual([hotelId]);
      expect(detail).toMatchObject({
        parentGroup: LOCATION.parentGroup,
        access: {
          locality: LOCATION.locality,
          mapsUrl: LOCATION.mapsUrl,
          airportDistanceKm: LOCATION.airportDistanceKm,
          airportDriveMinutes: LOCATION.airportDriveMinutes,
        },
        food: { cuisines: LOCATION.cuisines, servesAlcohol: true },
      });
      for (const view of [detail, ...items]) {
        for (const field of CLIENT_HIDDEN) expect(view).not.toHaveProperty(field);
      }
      for (const field of HOTEL_CATALOGUE_KEYS) expect(items[0]).not.toHaveProperty(field);
    }
  });
});
