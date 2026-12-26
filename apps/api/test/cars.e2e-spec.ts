import type {
  CarInput,
  DriversSheetFile,
  JourneyAddInput,
  RideInput,
  WeddingCars,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RideChanges } from "../src/modules/travel/cars/ride-changes.service.js";
import { startRooming, type RoomingSuite } from "./rooming-suite.js";
import { YEAR } from "./weddings-suite.js";

const PM = "local:pm";
const FRIDAY = `${YEAR}-11-19`;
const SUNDAY = `${YEAR}-11-22`;

type Home = Awaited<ReturnType<RoomingSuite["coming"]>>;
type Method = Parameters<RoomingSuite["on"]>[1];

/** The cars of a wedding, who rides in them, and what a changed journey does to a seat (TW-56, AC-11.3, D-388). */
describe("Cars (e2e)", () => {
  let rooming: RoomingSuite;
  let hospitality: string;
  let rsvp: string;

  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const call = (subject: string, method: Method, projectId: string, path = "", body?: object) =>
    rooming.on(subject, method, projectId, `/cars${path}`, body);
  const van = (extra: Partial<CarInput> = {}): CarInput => ({
    ...{ name: "Van 1", seats: 6, registration: "rj 27 ab 1234" },
    ...{ driverName: "Suresh", driverPhone: "98765 00001" },
    ...extra,
  });
  const addCar = async (projectId: string, extra: Partial<CarInput> = {}): Promise<string> => {
    const car = van(extra);
    const res = await call(hospitality, "post", projectId, "", car);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const { cars } = res.body.data as WeddingCars;
    return cars.find(({ name }) => name === car.name)?.id ?? "";
  };
  const pickup = (
    carId: string,
    guestIds: string[],
    extra: Partial<RideInput> = {},
  ): RideInput => ({
    ...{ carId, guestIds, direction: "arrival", notes: null },
    ...{ date: FRIDAY, time: "13:05", minutes: 120 },
    ...extra,
  });
  const addRide = async (projectId: string, body: RideInput): Promise<WeddingCars> => {
    const res = await call(hospitality, "post", projectId, "/rides", body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data;
  };
  const read = async (projectId: string, subject = hospitality): Promise<WeddingCars> =>
    (await call(subject, "get", projectId)).body.data;
  /** Who is in which car, a line for each ride. */
  const seatsOf = ({ cars, rides }: WeddingCars) =>
    rides.map(({ carId, time, people }) => {
      const car = cars.find(({ id }) => id === carId)?.name;
      return `${car} ${time} ${people.map(({ name }) => name).join(", ")}`;
    });
  const flies = async (projectId: string, home: Home, extra: Partial<JourneyAddInput> = {}) => {
    const res = await rooming.on(rsvp, "post", projectId, "/travel", {
      ...{ householdId: home.id, guestIds: home.guestIds, direction: "arrival", mode: "flight" },
      ...{ number: "6E 2131", from: "Mumbai", to: "", date: FRIDAY, time: "13:05" },
      ...{ needsPickup: true, notes: null, ...extra },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data.journeys[0].id as string;
  };

  beforeAll(async () => {
    rooming = await startRooming("E2E-Cars");
    hospitality = rooming.hospitality.subject;
    rsvp = rooming.rsvp.subject;
  });
  afterAll(async () => rooming.suite.close());

  it("are written down by name, and the driver's number is read by who rings them", async () => {
    const { id } = await rooming.hosted("Fleet", 0);
    expect(await read(id)).toEqual({ cars: [], rides: [] });
    const carId = await addCar(id);
    await addCar(id, { name: "Coach", seats: 40, driverName: "", driverPhone: "" });
    const { cars } = await read(id);
    expect(cars.map(({ name }) => name)).toEqual(["Coach", "Van 1"]);
    expect(cars[1]).toEqual({
      ...{ id: carId, name: "Van 1", seats: 6, registration: "RJ 27 AB 1234" },
      ...{ driverName: "Suresh", driverPhone: "+919876500001" },
    });
    expect(cars[0]).toMatchObject({ driverName: null, driverPhone: null });
    expect((await read(id, PM)).cars[1]?.driverPhone).toBe("+919876500001");
    expect((await read(id, rsvp)).cars[1]).toMatchObject({
      ...{ driverName: "Suresh", driverPhone: null },
    });

    const again = await call(hospitality, "post", id, "", van({ name: "van  1" }));
    expect(again.status).toBe(409);
    expect(messageOf(again)).toContain("another name");
  });

  it("meet people where they land, no more than there are seats", async () => {
    const wedding = await rooming.hosted("Seats", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha", "Tara"]);
    await flies(id, rao);
    const small = await addCar(id, { seats: 2 });
    const full = await call(hospitality, "post", id, "/rides", pickup(small, rao.guestIds));
    expect(full.status).toBe(409);
    expect(messageOf(full)).toBe("Van 1 takes 2, and these are 3.");
    const { prisma } = rooming.suite;
    await prisma.guest.update({ where: { id: rao.guestIds[2]! }, data: { ageBand: "infant" } });

    const { rides } = await addRide(id, pickup(small, rao.guestIds, { notes: "Sign: Rao" }));
    expect(rides).toHaveLength(1);
    expect(rides[0]).toMatchObject({
      ...{ carId: small, direction: "arrival", date: FRIDAY, time: "13:05", minutes: 120 },
      notes: "Sign: Rao",
    });
    expect(rides[0]?.people[0]).toMatchObject({
      ...{ name: "Vikram", household: { name: "Rao family" }, standing: "coming", change: null },
    });
    const smaller = await call(hospitality, "put", id, `/${small}`, van({ seats: 1 }));
    expect(messageOf(smaller)).toContain("Van 1 has 2 people in it on");
    expect((await call(hospitality, "put", id, `/${small}`, van({ seats: 3 }))).status).toBe(200);
  });

  it("are out on one ride at a time", async () => {
    const wedding = await rooming.hosted("Twice", 0);
    const { id } = wedding;
    const [rao, sethi] = [
      await rooming.coming(wedding, "Rao family", ["Vikram"]),
      await rooming.coming(wedding, "Sethi family", ["Rohan"]),
    ];
    const first = await addCar(id);
    const second = await addCar(id, { name: "Van 2" });
    await addRide(id, pickup(first, rao.guestIds));
    const meets = pickup(first, sethi.guestIds, { time: "14:30" });
    const refused = await call(hospitality, "post", id, "/rides", meets);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toBe("Van 1 is out from 13:05 to 15:05 then.");
    await addRide(id, { ...meets, carId: second });
    const back = await addRide(id, pickup(first, sethi.guestIds, { time: "15:05" }));
    // Whoever is put in a car leaves the one they were in, and an empty ride is called off.
    expect(seatsOf(back)).toEqual(["Van 1 13:05 Vikram", "Van 1 15:05 Rohan"]);
    const [ride] = back.rides;
    const both = pickup(first, [...rao.guestIds, ...sethi.guestIds], { time: "14:00" });
    const moved = await call(hospitality, "put", id, `/rides/${ride?.id}`, both);
    expect(moved.status, JSON.stringify(moved.body)).toBe(200);
    expect(seatsOf(moved.body.data)).toEqual(["Van 1 14:00 Vikram, Rohan"]);
    // Going home is another ride, and leaves the one that met them.
    const home = pickup(first, rao.guestIds, { direction: "departure", date: SUNDAY });
    expect(seatsOf(await addRide(id, home))).toHaveLength(2);
  });

  it("stay while they have rides, and a ride can be called off", async () => {
    const wedding = await rooming.hosted("Off", 0);
    const { id } = wedding;
    const { guestIds } = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const carId = await addCar(id);
    const { rides } = await addRide(id, pickup(carId, guestIds, { notes: "Wheelchair" }));
    const kept = await call(hospitality, "delete", id, `/${carId}`);
    expect(kept.status).toBe(409);
    expect(messageOf(kept)).toContain("Van 1 still has rides");
    const at = `/rides/${rides[0]?.id}`;
    expect((await call(hospitality, "delete", id, at)).body.data.rides).toEqual([]);
    expect((await call(hospitality, "delete", id, at)).status).toBe(404);
    expect((await call(hospitality, "delete", id, `/${carId}`)).body.data.cars).toEqual([]);

    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { entityId: { in: [carId, rides[0]?.id ?? ""] } },
      orderBy: { occurredAt: "asc" },
    });
    expect(events.map(({ entityType, action }) => `${entityType} ${action}`)).toEqual([
      ...["vehicle create", "transfer create", "transfer delete", "vehicle delete"],
    ]);
    expect(events[0]?.afterJson).toMatchObject({ name: "Van 1", hasDriverPhone: true });
    expect(JSON.stringify(events)).not.toMatch(/98765|Wheelchair/);
  });

  it("AC-11.3: a journey that changes flags the seat, and the hospitality team hears it once", async () => {
    const { prisma, app } = rooming.suite;
    const wedding = await rooming.hosted("Changed", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const [vikram = "", nisha = ""] = rao.guestIds;
    const journeyId = await flies(id, rao);
    const { rides } = await addRide(id, pickup(await addCar(id), rao.guestIds));
    const [ride] = rides;
    const run = () => app.get(RideChanges).run();
    const heard = (recipientId = rooming.hospitality.userId) =>
      prisma.notification.count({
        where: {
          recipientId,
          ...{ entityId: id, templateKey: "travel.look_again", channel: "in_app" },
        },
      });
    const changes = async () => (await read(id)).rides[0]?.people.map(({ change }) => change);
    const travel = (method: Method, path: string, body?: object) =>
      rooming.on(rsvp, method, id, `/travel${path}`, body);
    await run();
    expect(await heard()).toBe(0);
    expect(await changes()).toEqual([null, null]);

    expect((await travel("patch", `/${journeyId}`, { time: "16:20" })).status).toBe(200);
    expect(await changes()).toEqual(["moved", "moved"]);
    await run();
    await run();
    expect(await heard()).toBe(1);
    expect(await heard(await rooming.suite.userId(PM))).toBe(0);

    // The car goes at the new time: that settles it, and the next change is news again.
    const later = pickup(ride?.carId ?? "", rao.guestIds, { time: "16:20" });
    expect((await call(hospitality, "put", id, `/rides/${ride?.id}`, later)).status).toBe(200);
    expect(await changes()).toEqual([null, null]);
    await travel("post", `/${journeyId}/cancel`);
    expect(await changes()).toEqual(["off", "off"]);
    await run();
    expect(await heard()).toBe(2);

    // Somebody who says no is still in the car for the team to see, and saving the ride is no news of them.
    const answers = [{ guestId: vikram, functionId: wedding.sangeet, status: "not_attending" }];
    const reply = { channel: "phone", answers };
    await rooming.on(rsvp, "post", id, `/households/${rao.id}/replies`, reply);
    await call(hospitality, "put", id, `/rides/${ride?.id}`, later);
    await run();
    expect(await heard()).toBe(3);
    await call(hospitality, "put", id, `/rides/${ride?.id}`, { ...later, notes: "Two bags" });
    await run();
    expect(await heard()).toBe(3);
    const [seen] = (await read(id)).rides;
    expect(seen?.people.map(({ standing }) => standing)).toEqual(["not_coming", "coming"]);

    // Taken off the list they are gone, and cannot be put in another car.
    expect((await rooming.on(rsvp, "delete", id, `/guests/${nisha}`)).status).toBe(200);
    const gone = await call(hospitality, "put", id, `/rides/${ride?.id}`, later);
    expect(gone.status).toBe(409);
    expect((await read(id)).rides[0]?.people[1]?.standing).toBe("gone");
    await rooming.guestList(false);
    await run();
    expect(await heard()).toBe(3);
    await rooming.guestList(true);
    await run();
    expect(await heard()).toBe(4);
  });

  it("go on a sheet for the drivers, a day at a time, without those who no longer come", async () => {
    const wedding = await rooming.hosted("Sheet", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    await flies(id, rao);
    const { rides } = await addRide(id, pickup(await addCar(id), rao.guestIds));
    const sheet = (date: string, subject = hospitality) =>
      call(subject, "post", id, "/drivers-sheet", { date });
    const res = await sheet(FRIDAY);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { fileName, pdf, rideCount } = res.body.data as DriversSheetFile;
    expect(fileName).toMatch(new RegExp(`^ampm-.+-drivers-${FRIDAY}\\.pdf$`));
    expect(Buffer.from(pdf, "base64").subarray(0, 5).toString()).toBe("%PDF-");
    expect(rideCount).toBe(1);
    expect(messageOf(await sheet(SUNDAY))).toContain("No car goes out on");
    for (const subject of [PM, rsvp]) expect((await sheet(FRIDAY, subject)).status).toBe(403);

    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { projectId: id, action: "export" },
    });
    expect(events.map(({ afterJson }) => afterJson)).toEqual([
      { file: "drivers_sheet", date: FRIDAY, rowCount: 1, guests: 2 },
    ]);

    const answers = rao.guestIds.map((guestId) => ({
      ...{ guestId, functionId: wedding.sangeet, status: "not_attending" },
    }));
    const reply = { channel: "phone", answers };
    await rooming.on(rsvp, "post", id, `/households/${rao.id}/replies`, reply);
    expect((await sheet(FRIDAY)).status).toBe(409);
    expect((await read(id)).rides[0]?.id).toBe(rides[0]?.id);
  });

  it("are planned by hospitality, changed by who runs the wedding, and read by the RSVP team", async () => {
    const wedding = await rooming.hosted("Rights", 0);
    const { id } = wedding;
    const { guestIds } = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const carId = await addCar(id);
    const { rides } = await addRide(id, pickup(carId, guestIds));
    const at = `/rides/${rides[0]?.id}`;
    for (const subject of [PM, rsvp]) {
      expect((await call(subject, "post", id, "", van({ name: "Van 2" }))).status).toBe(403);
      expect((await call(subject, "post", id, "/rides", pickup(carId, guestIds))).status).toBe(403);
      expect((await call(subject, "delete", id, at)).status).toBe(403);
    }
    const later = pickup(carId, guestIds, { time: "14:00" });
    expect((await call(PM, "put", id, at, later)).status).toBe(200);
    expect((await call(rsvp, "put", id, at, later)).status).toBe(403);
    expect(seatsOf(await read(id, rsvp))).toEqual(["Van 1 14:00 Vikram"]);

    const other = await rooming.hosted("Other", 0);
    const elsewhere = await rooming.coming(other, "Mehta", ["Dev"]);
    const strangers = pickup(carId, elsewhere.guestIds);
    expect((await call(hospitality, "post", id, "/rides", strangers)).status).toBe(409);
    expect((await call(hospitality, "post", other.id, "/rides", strangers)).status).toBe(404);
    expect((await call(hospitality, "put", other.id, `/${carId}`, van())).status).toBe(404);
    await rooming.guestList(false);
    expect((await call(hospitality, "get", id)).status).toBe(404);
    await rooming.guestList(true);
  });
});
