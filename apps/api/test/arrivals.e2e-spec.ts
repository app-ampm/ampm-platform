import {
  indiaDay,
  type ArrivalsDay,
  type CarInput,
  type Journey,
  type JourneyAddInput,
  type WeddingCars,
  type WeddingTravel,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RideChanges } from "../src/modules/travel/cars/ride-changes.service.js";
import { startRooming, type RoomingSuite } from "./rooming-suite.js";
import { YEAR } from "./weddings-suite.js";

const PM = "local:pm";
const TODAY = indiaDay(new Date());
const FRIDAY = `${YEAR}-11-19`;

type Home = Awaited<ReturnType<RoomingSuite["coming"]>>;
type Method = Parameters<RoomingSuite["on"]>[1];

/** The day the guests come: who is here, what is late, whom to ring and where they sleep (TW-56, D-390). */
describe("Arrivals (e2e)", () => {
  let rooming: RoomingSuite;
  let rsvp: string;
  let hospitality: string;

  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const call = (subject: string, method: Method, projectId: string, path = "", body?: object) =>
    rooming.on(subject, method, projectId, `/travel${path}`, body);
  const comes = async (projectId: string, home: Home, extra: Partial<JourneyAddInput> = {}) => {
    const res = await call(rsvp, "post", projectId, "", {
      ...{ householdId: home.id, guestIds: home.guestIds, direction: "arrival", mode: "flight" },
      ...{ number: "6E 2131", from: "Mumbai", to: "", date: TODAY, time: "13:05" },
      ...{ needsPickup: true, notes: null, ...extra },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data.journeys[0] as Journey;
  };
  const arrived = (projectId: string, journeyId: string, isHere = true, subject = hospitality) =>
    call(subject, "post", projectId, `/${journeyId}/arrived`, { isHere });
  const late = (projectId: string, journeyId: string, time: string | null) =>
    call(hospitality, "post", projectId, `/${journeyId}/late`, { time });
  const journeysOf = async (projectId: string): Promise<Journey[]> =>
    ((await call(rsvp, "get", projectId)).body.data as WeddingTravel).journeys;

  beforeAll(async () => {
    rooming = await startRooming("E2E-Arrivals");
    rsvp = rooming.rsvp.subject;
    hospitality = rooming.hospitality.subject;
  });
  afterAll(async () => rooming.suite.close());

  it("marks a family as here, once, and takes it back", async () => {
    const wedding = await rooming.hosted("Here", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const journey = await comes(id, rao);
    expect(journey).toMatchObject({ arrivedAt: null, lateBy: null });

    const [here] = (await arrived(id, journey.id)).body.data.journeys as Journey[];
    expect(Date.parse(here?.arrivedAt ?? "")).toBeGreaterThan(Date.now() - 60_000);
    // Pressed again by somebody else, the first time stands.
    const again = (await arrived(id, journey.id, true, rsvp)).body.data.journeys[0] as Journey;
    expect(again.arrivedAt).toBe(here?.arrivedAt);

    const back = (await arrived(id, journey.id, false)).body.data.journeys[0] as Journey;
    expect(back.arrivedAt).toBeNull();
    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { entityType: "travel_segment", entityId: journey.id },
      orderBy: { occurredAt: "asc" },
    });
    expect(events.map(({ action }) => action)).toEqual(["create", "update", "update"]);
    expect(events[1]?.afterJson).toEqual({ arrivedAt: here?.arrivedAt });
  });

  it("does not change how somebody came once they are here, nor puts them on another one", async () => {
    const wedding = await rooming.hosted("Settled", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const journey = await comes(id, rao);
    await arrived(id, journey.id);
    const refused = [
      await call(rsvp, "patch", id, `/${journey.id}`, { time: "15:00" }),
      await call(rsvp, "post", id, `/${journey.id}/cancel`),
      await late(id, journey.id, "15:00"),
      await call(rsvp, "post", id, "", {
        ...{ householdId: rao.id, guestIds: rao.guestIds, direction: "arrival", mode: "train" },
        ...{ number: "", from: "", to: "", date: TODAY, time: null },
        ...{ needsPickup: false, notes: null },
      }),
    ];
    expect(refused.map(({ status }) => status)).toEqual([409, 409, 409, 409]);
    expect(messageOf(refused[0]!)).toContain("They are here already");
    // How they go home is another matter.
    await comes(id, rao, { direction: "departure", date: FRIDAY });
  });

  it("has nobody here before their day, and nobody who goes home", async () => {
    const wedding = await rooming.hosted("Too soon", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const coming = await comes(id, rao, { date: FRIDAY });
    const going = await comes(id, rao, { direction: "departure" });
    const soon = await arrived(id, coming.id);
    expect(soon.status).toBe(409);
    expect(messageOf(soon)).toContain("another day");
    expect((await arrived(id, going.id)).status).toBe(404);
  });

  it("makes a flight late for every household on it that is not here yet", async () => {
    const wedding = await rooming.hosted("Late", 0);
    const { id } = wedding;
    const rao = await comes(id, await rooming.coming(wedding, "Rao family", ["Vikram"]));
    const mehta = await comes(id, await rooming.coming(wedding, "Mehta", ["Dev"]), {
      number: "6e2131",
    });
    const iyer = await comes(id, await rooming.coming(wedding, "Iyer", ["Leela"]));
    const train = await comes(id, await rooming.coming(wedding, "Khan", ["Zara"]), {
      ...{ mode: "train", number: "12951" },
      time: null,
    });
    await arrived(id, iyer.id);
    const told = await late(id, rao.id, "13:45");
    expect(told.body.data.journeys.map((each: Journey) => each.lateBy)).toEqual([40, 40]);
    const byId = async () =>
      new Map((await journeysOf(id)).map(({ id: own, time, lateBy }) => [own, [time, lateBy]]));
    expect(await byId()).toEqual(
      new Map([
        [rao.id, ["13:05", 40]],
        [mehta.id, ["13:05", 40]],
        [iyer.id, ["13:05", null]],
        [train.id, [null, null]],
      ]),
    );

    // One without a time has nothing to be late for.
    const timeless = await late(id, train.id, "15:00");
    expect(timeless.status).toBe(409);
    expect(messageOf(timeless)).toContain("Nobody has written down their time");
    expect((await late(id, rao.id, "25:00")).status).toBe(400);

    // Its own time again, or a new one written down: it is on time.
    expect((await late(id, rao.id, "13:05")).body.data.journeys[0].lateBy).toBeNull();
    await late(id, rao.id, "12:50");
    expect((await byId()).get(mehta.id)).toEqual(["13:05", -15]);
    const moved = await call(rsvp, "patch", id, `/${rao.id}`, { time: "14:00" });
    expect(moved.body.data.journeys[0]).toMatchObject({ time: "14:00", lateBy: null });
    const noted = await call(rsvp, "patch", id, `/${mehta.id}`, { notes: "One suitcase" });
    expect(noted.body.data.journeys[0].lateBy).toBe(-15);
  });

  it("has the car of a late flight looked at again, and not once its people are here", async () => {
    const wedding = await rooming.hosted("Late cars", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const journey = await comes(id, rao, { time: "23:30" });
    const cars = (method: Method, path = "", body?: object) =>
      rooming.on(hospitality, method, id, `/cars${path}`, body);
    const van: CarInput = {
      ...{ name: "Van 1", seats: 6, registration: null },
      ...{ driverName: null, driverPhone: null },
    };
    const added = (await cars("post", "", van)).body.data as WeddingCars;
    const ride = {
      ...{ carId: added.cars[0]?.id, guestIds: rao.guestIds, direction: "arrival", notes: null },
      ...{ date: TODAY, time: "23:30", minutes: 90 },
    };
    const planned = (await cars("post", "/rides", ride)).body.data as WeddingCars;
    const change = async () =>
      ((await cars("get")).body.data as WeddingCars).rides[0]?.people[0]?.change;
    const toldAt = async () =>
      (
        await rooming.suite.prisma.transferPassenger.findFirstOrThrow({
          where: { projectId: id, guestId: rao.guestIds[0] ?? "" },
        })
      ).changeToldAt;
    const look = () => rooming.suite.app.get(RideChanges).run();
    expect(await change()).toBeNull();

    // Forty minutes late is ten past midnight, the next day.
    await late(id, journey.id, "00:10");
    expect(await change()).toBe("moved");
    await look();
    expect(await toldAt()).not.toBeNull();
    await cars("put", `/rides/${planned.rides[0]?.id}`, { ...ride, minutes: 120 });
    expect(await change()).toBeNull();
    await look();
    expect(await toldAt()).toBeNull();

    // On time after all, and here before anybody changed the car.
    await late(id, journey.id, null);
    expect(await change()).toBe("moved");
    await arrived(id, journey.id);
    expect(await change()).toBeNull();
    await look();
    expect(await toldAt()).toBeNull();
  });

  it("says whom to ring and where they sleep, each to whoever may read it", async () => {
    const wedding = await rooming.hosted("Who and where");
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const mehta = await rooming.coming(wedding, "Mehta", ["Dev"]);
    const nishas = { phone: "+919820012345" };
    await rooming.suite.prisma.guest.update({ where: { id: rao.guestIds[1] }, data: nishas });
    const [room] = await rooming.rooms(id, ["214"]);
    await rooming.board(rsvp, "put", id, `/${room?.id}/people`, { guestIds: rao.guestIds });
    const [both, alone] = [await comes(id, rao), await comes(id, mehta, { number: "AI 471" })];

    const day = async (subject: string, date = TODAY): Promise<ArrivalsDay> =>
      (await call(subject, "get", id, `/arrivals?date=${date}`)).body.data;
    const { homes } = await day(hospitality);
    expect(homes).toHaveLength(2);
    expect(homes.find(({ journeyId }) => journeyId === both.id)).toMatchObject({
      ring: { name: "Nisha", phone: "+919820012345" },
      rooms: [{ number: "214", isConfirmed: false }],
    });
    expect(homes.find(({ journeyId }) => journeyId === alone.id)).toMatchObject({
      ...{ ring: null, rooms: [] },
    });
    // Somebody who comes on their own is rung through their household's contact.
    await comes(id, rao, { guestIds: [rao.guestIds[0]!], number: "UK 627" });
    const apart = (await day(PM)).homes.flatMap(({ ring }) => ring?.name ?? []);
    expect(apart).toEqual(["Nisha", "Nisha"]);
    expect(await day(rsvp, FRIDAY)).toEqual({ date: FRIDAY, homes: [] });
    expect((await call(rsvp, "get", id, "/arrivals")).status).toBe(400);
    expect((await call(PM, "post", id, `/${both.id}/arrived`, { isHere: true })).status).toBe(403);
  });
});
