import {
  addDays,
  indiaDay,
  type DepartureRequest,
  type LeavingHome,
  type WeddingDepartures,
} from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { TravelRecord } from "../src/modules/travel/travel.record.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import { startRooming, type RoomingSuite } from "./rooming-suite.js";

const SA = "local:admin";
const PM = "local:pm";
const FLAGS = "/admin/configurations/feature.flags";
const TODAY = indiaDay(new Date());

/** The days a wedding's guests go home (TW-55, D-424): who has left, and who is still here. */
describe("Guests go home (e2e)", () => {
  let rooming: RoomingSuite;
  let hospitality: string;
  let wedding: { readonly id: string; readonly sangeet: string };
  let home: { readonly id: string; readonly guestIds: string[] };
  let roomId: string;

  const weddingDay = async (on: boolean) => {
    const value = { weddings: true, guests: true, ...(on ? { wedding_day: true } : {}) };
    expect((await rooming.suite.call(SA, "put", FLAGS, { value })).status).toBe(200);
  };
  const say = (body: Partial<DepartureRequest> = {}, subject = hospitality) =>
    rooming.on(subject, "put", wedding.id, "/departures", {
      ...{ guestIds: home.guestIds, outcome: "left" },
      ...body,
    });
  const read = async (subject = PM): Promise<WeddingDepartures> => {
    const res = await rooming.on(subject, "get", wedding.id, "/departures");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const kapoors = async (): Promise<LeavingHome[]> =>
    (await read()).homes.filter(({ household }) => household.id === home.id);
  const standings = async () =>
    (await kapoors()).flatMap(({ people }) => people.map(({ standing }) => standing));
  const nights = (checkIn: string, checkOut: string) =>
    rooming.suite.prisma.roomAllocation.updateMany({
      where: { id: roomId },
      data: { checkInDate: new Date(checkIn), checkOutDate: new Date(checkOut) },
    });
  const keyBack = (at: string | null) =>
    rooming.suite.prisma.roomAllocation.update({
      where: { id: roomId },
      data: at
        ? {
            status: "checked_out",
            checkedInAt: new Date(`${addDays(TODAY, -2)}T09:00:00Z`),
            checkedOutAt: new Date(at),
          }
        : { status: "confirmed", checkedInAt: null, checkedOutAt: null },
    });
  const fliesOn = async (date: string, guestIds = home.guestIds) => {
    const flight = { mode: "flight", number: "6e 2132", from: null, to: "Mumbai", time: "20:15" };
    const rest = { date, needsPickup: false, notes: null };
    const body = { householdId: home.id, direction: "departure", guestIds, ...flight, ...rest };
    const res = await rooming.on(hospitality, "post", wedding.id, "/travel", body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data.journeys[0].id as string;
  };

  beforeAll(async () => {
    rooming = await startRooming("E2E-Departures");
    hospitality = rooming.hospitality.subject;
    await weddingDay(true);
  });
  afterAll(async () => rooming.suite.close());

  /** Two in one confirmed room that they leave tomorrow. */
  beforeEach(async () => {
    wedding = await rooming.hosted(`Departures ${Math.random().toString(36).slice(2, 8)}`);
    home = await rooming.coming(wedding, "Kapoor", ["Rohan", "Meera"]);
    const [room] = await rooming.rooms(wedding.id, ["214"], { isApart: true });
    roomId = room?.id ?? "";
    const { guestIds } = home;
    await rooming.board(rooming.rsvp.subject, "put", wedding.id, `/${roomId}/people`, { guestIds });
    await nights(addDays(TODAY, -2), addDays(TODAY, 1));
  });

  it("shows whoever sleeps in a room as here, on the last morning of it", async () => {
    const { from, homes } = await read();
    expect(from).toBe(addDays(TODAY, -2));
    expect(homes).toMatchObject([
      {
        household: { id: home.id, name: "Kapoor" },
        date: addDays(TODAY, 1),
        journeyId: null,
        people: [
          { name: "Rohan", standing: "here", at: null, by: null },
          { name: "Meera", standing: "here" },
        ],
        rooms: [{ number: "214", keyBackAt: null }],
      },
    ]);
  });

  it("goes by the flight once there is one, and by each for a household that parts", async () => {
    const [rohan = ""] = home.guestIds;
    const journeyId = await fliesOn(TODAY, [rohan]);
    expect(await kapoors()).toMatchObject([
      { date: TODAY, journeyId, people: [{ name: "Rohan" }] },
      { date: addDays(TODAY, 1), journeyId: null, people: [{ name: "Meera" }] },
    ]);
  });

  it("writes down who left and who never came, and by whom, once", async () => {
    const [rohan = "", meera = ""] = home.guestIds;
    const left = await say({ guestIds: [rohan] });
    expect(left.status, JSON.stringify(left.body)).toBe(200);
    await say({ guestIds: [meera], outcome: "never_came" }, rooming.rsvp.subject);
    const [first] = await kapoors();
    expect(first?.people).toMatchObject([
      { standing: "left", at: expect.any(String), by: expect.any(String) },
      { standing: "never_came", at: null, by: expect.any(String) },
    ]);
    await say({ guestIds: [rohan] });
    const [again] = await kapoors();
    expect(again?.people[0]?.at).toBe(first?.people[0]?.at);
    expect((await auditsOf(rooming.suite, wedding.id)).slice(-2)).toMatchObject([
      { afterJson: { outcome: "left", guestIds: [rohan] } },
      { afterJson: { outcome: "never_came", guestIds: [meera] } },
    ]);
  });

  it("takes back what was pressed by mistake, and puts one right with one press", async () => {
    await say();
    await say({ outcome: "never_came" });
    expect(await standings()).toEqual(["never_came", "never_came"]);
    expect((await say({ outcome: null })).status).toBe(200);
    expect(await standings()).toEqual(["here", "here"]);
  });

  it("counts a key that was given back, but not while AMPM knows a flight still to come", async () => {
    await keyBack(`${TODAY}T05:30:00.000Z`);
    expect(await standings()).toEqual(["left", "left"]);
    await fliesOn(TODAY);
    expect(await standings()).toEqual(["here", "here"]);
    await rooming.suite.prisma.travelSegment.updateMany({
      where: { projectId: wedding.id },
      data: { travelDate: new Date(addDays(TODAY, -1)) },
    });
    expect(await standings()).toEqual(["left", "left"]);
  });

  it("leaves out whoever says no after all, unless they were there", async () => {
    await rooming.suite.prisma.guestFunctionAttendance.updateMany({
      where: { guestId: { in: home.guestIds } },
      data: { status: "not_attending" },
    });
    expect(await kapoors()).toEqual([]);
    await rooming.suite.prisma.roomAllocation.update({
      where: { id: roomId },
      data: { status: "checked_in", checkedInAt: new Date() },
    });
    expect(await standings()).toEqual(["here", "here"]);
  });

  it("is refused before the wedding, and for somebody who is on no list of it", async () => {
    await nights(addDays(TODAY, 3), addDays(TODAY, 5));
    const early = await say();
    expect(early.status).toBe(409);
    expect(messageOf(early)).toContain("Nobody can have left before");
    expect((await say({ outcome: null })).status).toBe(200);
    await nights(addDays(TODAY, -2), addDays(TODAY, 1));
    const { guestIds } = await rooming.coming(
      await rooming.hosted("Departures of another"),
      "Rao",
      ["Anil"],
    );
    expect((await say({ guestIds })).status).toBe(409);
  });

  it("is Hospitality's and the RSVP team's; the Project Manager reads it, and nobody else", async () => {
    expect((await say({}, PM)).status).toBe(403);
    expect((await say({}, "local:ht")).status).toBe(404);
    expect((await rooming.on("local:fa", "get", wedding.id, "/departures")).status).toBe(404);
    expect((await rooming.on("local:client", "get", wedding.id, "/departures")).status).toBe(404);
    expect(await standings()).toEqual(["here", "here"]);
  });

  it("is told to a guest who asks, and gone once they are erased", async () => {
    await say();
    const [guestId = ""] = home.guestIds;
    const record = rooming.suite.app.get(TravelRecord);
    const { parts } = await record.held({ projectId: wedding.id, guestId, householdId: home.id });
    expect(JSON.stringify(parts)).toContain("that you left");
    const erased = await rooming.suite.call(
      SA,
      "post",
      `/guests-admin/data/weddings/${wedding.id}/guests/${guestId}/erase`,
      { askedBy: "guest" },
    );
    expect(erased.status, JSON.stringify(erased.body)).toBe(200);
    const rows = await rooming.suite.prisma.guestDeparture.count({ where: { guestId } });
    expect(rows).toBe(0);
  });

  it("isn’t there while the wedding day is switched off", async () => {
    await weddingDay(false);
    expect((await rooming.on(PM, "get", wedding.id, "/departures")).status).toBe(404);
    expect((await say()).status).toBe(404);
    await weddingDay(true);
  });
});
