import type { Journey, JourneyAddInput, JourneysChanged, WeddingTravel } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startRooming, type RoomingSuite } from "./rooming-suite.js";
import { YEAR } from "./weddings-suite.js";

const PM = "local:pm";
const HT = "local:ht";
const FRIDAY = `${YEAR}-11-19`;

type Home = Awaited<ReturnType<RoomingSuite["coming"]>>;

/** How a wedding's guests come and go home (TW-56, D-386): the RSVP and hospitality teams write it down. */
describe("Travel (e2e)", () => {
  let rooming: RoomingSuite;
  let rsvp: string;
  let hospitality: string;

  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const call = (
    subject: string,
    method: Parameters<RoomingSuite["on"]>[1],
    projectId: string,
    path = "",
    body?: object,
  ) => rooming.on(subject, method, projectId, `/travel${path}`, body);
  const flight = ({ id, guestIds }: Home, extra: Partial<JourneyAddInput> = {}) => ({
    ...{ householdId: id, guestIds, direction: "arrival", mode: "flight", number: "6e  2131" },
    ...{ from: "Mumbai", to: "", date: FRIDAY, time: "13:05", needsPickup: true, notes: null },
    ...extra,
  });
  const add = async (projectId: string, body: object): Promise<Journey[]> => {
    const res = await call(rsvp, "post", projectId, "", body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return (res.body.data as JourneysChanged).journeys;
  };
  const read = async (projectId: string, subject = rsvp): Promise<WeddingTravel> =>
    (await call(subject, "get", projectId)).body.data;
  const namesOn = ({ people }: Pick<Journey, "people">) => people.map(({ name }) => name);

  beforeAll(async () => {
    rooming = await startRooming("E2E-Travel");
    rsvp = rooming.rsvp.subject;
    hospitality = rooming.hospitality.subject;
  });
  afterAll(async () => rooming.suite.close());

  it("has a household's flight as it was told, and who has not said how they come", async () => {
    const wedding = await rooming.hosted("Flights", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha", "Tara"]);
    await rooming.coming(wedding, "Mehta", ["Dev"]);
    expect(await read(id)).toEqual({ journeys: [], missing: { arrival: 4, departure: 4 } });
    const [vikram, nisha, tara] = rao.guestIds;

    const [journey] = await add(id, flight(rao, { guestIds: [vikram!, nisha!] }));
    expect(journey).toMatchObject({
      household: { id: rao.id, name: "Rao family" },
      ...{ direction: "arrival", mode: "flight", number: "6E 2131", from: "Mumbai", to: null },
      ...{ date: FRIDAY, time: "13:05", needsPickup: true, status: "planned" },
    });
    expect(namesOn(journey!)).toEqual(["Vikram", "Nisha"]);
    expect(journey?.people[0]?.standing).toBe("coming");

    const waiting = async (query: string) =>
      (await call(rsvp, "get", id, `/waiting${query}`)).body.data.items;
    expect((await read(id)).missing).toEqual({ arrival: 2, departure: 4 });
    expect((await waiting("")).map(namesOn)).toEqual([["Dev"], ["Tara"]]);
    expect((await waiting("?search=rao")).map(namesOn)).toEqual([["Tara"]]);
    expect(await waiting("?direction=departure&limit=1")).toHaveLength(1);

    const home = (await call(rsvp, "get", id, `/homes/${rao.id}`)).body.data;
    expect(namesOn(home)).toEqual(["Vikram", "Nisha", "Tara"]);
    expect(home.journeys).toHaveLength(1);
    expect(home.wedding.dateFrom <= home.wedding.dateTo).toBe(true);
    expect(home.people[2].guestId).toBe(tara);
  });

  it("has nobody come twice: who is put on a journey leaves the one they were on", async () => {
    const wedding = await rooming.hosted("Once", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const [vikram, nisha] = rao.guestIds;
    const [first] = await add(id, flight(rao));
    await add(
      id,
      flight(rao, { direction: "departure", number: "6E 5001", date: `${YEAR}-11-22` }),
    );

    const train = { mode: "train" as const, number: "12951", guestIds: [nisha!] };
    const [second, left] = await add(id, flight(rao, train));
    expect(namesOn(second!)).toEqual(["Nisha"]);
    expect(left).toMatchObject({ id: first?.id, status: "planned" });
    expect(namesOn(left!)).toEqual(["Vikram"]);

    // Everybody on the train: nobody is on the flight, so that is called off. How they go home is not touched.
    const all = { guestIds: [vikram!, nisha!] };
    const moved = await call(rsvp, "patch", id, `/${second?.id}`, all);
    expect(moved.body.data.journeys).toHaveLength(2);
    const { journeys } = await read(id);
    expect(journeys.map(({ number }) => number)).toEqual(["12951", "6E 5001"]);
    expect((await call(rsvp, "patch", id, `/${first?.id}`, { time: "14:00" })).status).toBe(404);
  });

  it("changes only what is sent, and calls one off", async () => {
    const wedding = await rooming.hosted("Changes", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    const [journey] = await add(id, flight(rao));
    const at = `/${journey?.id}`;
    const late = await call(hospitality, "patch", id, at, { time: "15:40", notes: "Wants tea" });
    expect(late.body.data.journeys).toEqual([{ ...journey, time: "15:40", notes: "Wants tea" }]);
    expect((await call(rsvp, "patch", id, at, {})).status).toBe(400);
    expect((await call(rsvp, "patch", id, at, { time: "25:40" })).status).toBe(400);

    const off = await call(rsvp, "post", id, `${at}/cancel`);
    expect(off.body.data.journeys[0]).toMatchObject({ id: journey?.id, status: "cancelled" });
    expect(await read(id)).toEqual({ journeys: [], missing: { arrival: 1, departure: 1 } });
    expect((await call(rsvp, "post", id, `${at}/cancel`)).status).toBe(404);

    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { entityType: "travel_segment", entityId: journey?.id ?? "" },
    });
    expect(events.map(({ action }) => action)).toEqual(["create", "update", "update"]);
    expect(events[1]?.afterJson).toMatchObject({ time: "15:40", hasNotes: true });
    expect(JSON.stringify(events)).not.toContain("tea");
  });

  it("keeps a journey to its own household, and to people who are on the list", async () => {
    const wedding = await rooming.hosted("Homes", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const mehta = await rooming.coming(wedding, "Mehta", ["Dev"]);
    const other = await rooming.hosted("Homes elsewhere", 0);
    const mixed = await call(rsvp, "post", id, "", flight(rao, { guestIds: mehta.guestIds }));
    expect(mixed.status).toBe(409);
    expect(messageOf(mixed)).toContain("no longer in this household");
    expect((await call(rsvp, "post", other.id, "", flight(rao))).status).toBe(404);
    expect((await call(rsvp, "get", other.id, `/homes/${rao.id}`)).status).toBe(404);
    expect((await call(rsvp, "post", id, "", flight(rao, { guestIds: [] }))).status).toBe(400);

    // Somebody who no longer comes stays on it, marked so, and somebody who left the list too.
    const [journey] = await add(id, flight(rao));
    const [vikram, nisha] = rao.guestIds;
    const { prisma } = rooming.suite;
    const said = { status: "not_attending" } as const;
    await prisma.guestFunctionAttendance.updateMany({ where: { guestId: vikram }, data: said });
    await prisma.guest.update({
      where: { id: nisha },
      data: { status: "removed", deletedAt: new Date() },
    });
    const [now] = (await read(id)).journeys;
    expect(now?.people.map(({ standing }) => standing)).toEqual(["not_coming", "gone"]);

    // With only somebody who is gone left on it, it is nobody's.
    await add(id, flight(rao, { guestIds: [vikram!], number: "AI 612" }));
    const { journeys } = await read(id);
    expect(journeys.map(({ number }) => number)).toEqual(["AI 612"]);
    expect(journey?.id).not.toBe(journeys[0]?.id);
  });

  it("is written by the RSVP and hospitality teams, read by the project manager, and nobody else's", async () => {
    const wedding = await rooming.hosted("Rights", 0);
    const { id } = wedding;
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram"]);
    expect((await call(hospitality, "post", id, "", flight(rao))).status).toBe(201);
    expect((await read(id, PM)).journeys).toHaveLength(1);
    expect((await call(PM, "post", id, "", flight(rao))).status).toBe(403);
    expect((await call(HT, "get", id)).status).toBe(404);
    expect((await call("local:fa", "get", id)).status).toBe(404);
    const creative = await rooming.suite.staff("travel-cd", "creative", id);
    expect((await call(creative.subject, "get", id)).status).toBe(404);
  });

  it("is not there while the guest list is off", async () => {
    const { id } = await rooming.hosted("Off", 0);
    await rooming.guestList(false);
    expect((await call(rsvp, "get", id)).status).toBe(404);
    await rooming.guestList(true);
  });
});
