import type { RoomOnBoard } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FORT, NOBODY } from "./functions-suite.js";
import { EMPTY_ROOM, NIGHTS, startRooming, type RoomingSuite } from "./rooming-suite.js";
import { YEAR } from "./weddings-suite.js";

const PM = "local:pm";
const HT = "local:ht";
const FA = "local:fa";

/** The rooms on a wedding's rooming board (TW-55, D-383): which there are, how many there may be, and who says yes. */
describe("The rooming board (e2e)", () => {
  let rooming: RoomingSuite;
  let rsvp: string;
  let hospitality: string;

  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const numbersOf = (rooms: readonly RoomOnBoard[]) => rooms.map(({ number }) => number);
  const setStatus = (subject: string, projectId: string, roomIds: string[], status: string) =>
    rooming.board(subject, "post", projectId, "/status", { roomIds, status });

  beforeAll(async () => {
    rooming = await startRooming("E2E-Rooming");
    rsvp = rooming.rsvp.subject;
    hospitality = rooming.hospitality.subject;
  });
  afterAll(async () => rooming.suite.close());

  it("has the rooms the team puts there, in the order somebody walks past them", async () => {
    const { id } = await rooming.hosted("Board");
    await rooming.rooms(id, ["212", "21"], { wing: "Lake wing", floor: "2" });
    await rooming.rooms(id, ["111"], { wing: "Lake wing", floor: "1", isStepFree: true });
    await rooming.rooms(id, ["9"], { wing: "Garden wing", keptFor: " the couple " });
    const { hotels, held, rooms } = await rooming.read(id);
    expect(hotels[0]?.kinds.map((kind) => kind.id)).toContain(rooming.double);
    expect(held).toEqual([{ categoryId: rooming.double, ...NIGHTS, rooms: 5 }]);
    expect(numbersOf(rooms)).toEqual(["9", "111", "21", "212"]);
    expect(rooms[0]).toMatchObject({ keptFor: "the couple", status: "proposed", people: [] });
    expect(rooms[1]).toMatchObject({ isStepFree: true, extraBeds: 0, ...NIGHTS });
  });

  it("GP-11: has no more rooms on any night than the hotel holds, unless one was booked apart", async () => {
    const { id } = await rooming.hosted("Held", 2);
    await rooming.rooms(id, ["1", "2"]);
    const more = { ...EMPTY_ROOM, categoryId: rooming.double, numbers: ["3"] };
    const refused = await rooming.board(rsvp, "post", id, "", more);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("All 2 of these rooms held for 19 November");
    expect((await rooming.board(rsvp, "post", id, "", { ...more, isApart: true })).status).toBe(
      201,
    );
    // Another kind of room, of which none is held.
    const suite = { ...more, categoryId: rooming.lakeView, numbers: ["4"] };
    expect(messageOf(await rooming.board(rsvp, "post", id, "", suite))).toContain("holds none");
    // One more night than the rooms are held for.
    const [first] = (await rooming.read(id)).rooms;
    const longer = { checkOut: `${YEAR}-11-23` };
    expect((await rooming.board(rsvp, "patch", id, `/${first?.id}`, longer)).status).toBe(409);
  });

  it("keeps the hotel from getting rooms back that are on it", async () => {
    const { id } = await rooming.hosted("Given back", 3);
    const [one] = await rooming.rooms(id, ["1", "2"]);
    const { blocks } = (await rooming.on(PM, "get", id, "/room-blocks")).body.data;
    const give = (roomsGivenBack: number) =>
      rooming.on(PM, "patch", id, `/room-blocks/${blocks[0].id}`, { roomsGivenBack });
    const refused = await give(2);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("2 of these rooms are on the rooming board");
    expect((await give(1)).status).toBe(200);
    expect((await setStatus(PM, id, [one?.id ?? ""], "cancelled")).status).toBe(200);
    expect((await give(2)).status).toBe(200);
    expect(numbersOf((await rooming.read(id)).rooms)).toEqual(["2"]);
  });

  it("has a number once for the same nights, and tells wings apart", async () => {
    const { id } = await rooming.hosted("Numbers");
    const [room] = await rooming.rooms(id, ["12a"], { wing: "Lake" });
    const add = (extra: object) =>
      rooming.board(rsvp, "post", id, "", {
        ...EMPTY_ROOM,
        ...{ categoryId: rooming.double, numbers: ["12A"], wing: "lake", ...extra },
      });
    expect((await add({})).body.error.details).toEqual([
      { path: "numbers", message: "Room 12A is on the board for these nights already" },
    ]);
    expect((await add({ numbers: ["7", "7"] })).status).toBe(400);
    expect((await add({ wing: "Garden" })).status).toBe(201);
    // Two whose numbers the hotel has not given yet are two rooms.
    expect((await add({ numbers: [null, " "] })).status).toBe(201);
    const [other] = await rooming.rooms(id, ["13"], { wing: "Lake" });
    const same = await rooming.board(rsvp, "patch", id, `/${other?.id}`, { number: "12a" });
    expect(same.status).toBe(400);
    expect((await rooming.board(rsvp, "patch", id, `/${room?.id}`, { floor: "1" })).status).toBe(
      200,
    );
  });

  it("refuses nights that make no sense, and a room at a hotel that is not the wedding's", async () => {
    const { id } = await rooming.hosted("Wrong");
    const add = async (extra: object) => {
      const body = { ...EMPTY_ROOM, categoryId: rooming.double, numbers: [null], ...extra };
      const res = await rooming.board(rsvp, "post", id, "", body);
      return { status: res.status, path: res.body.error?.details?.[0]?.path };
    };
    expect(await add({ checkOut: NIGHTS.checkIn })).toEqual({ status: 400, path: "checkOut" });
    expect(await add({ numbers: [] })).toEqual({ status: 400, path: "numbers" });
    const elsewhere = await rooming.suite.prisma.hotelRoomCategory.findFirstOrThrow({
      where: { hotel: { slug: FORT } },
    });
    expect(await add({ categoryId: elsewhere.id })).toEqual({ status: 400, path: "categoryId" });
    expect((await rooming.board(rsvp, "patch", id, `/${NOBODY}`, { floor: "1" })).status).toBe(404);
    const [room] = await rooming.rooms(id, ["1"]);
    const { id: other } = await rooming.hosted("Wrong too");
    expect((await rooming.board(rsvp, "patch", other, `/${room?.id}`, { floor: "1" })).status).toBe(
      404,
    );
  });

  it("is confirmed by the hospitality team, and has to be again when somebody else changes it", async () => {
    const wedding = await rooming.hosted("Confirmed");
    const { id } = wedding;
    const { guestIds } = await rooming.coming(wedding, "Sethi family", ["Rohan", "Meera"]);
    const [room, empty, kept] = [
      ...(await rooming.rooms(id, ["211", "212"])),
      ...(await rooming.rooms(id, ["213"], { keptFor: "the couple" })),
    ].map((each) => each.id);
    if (!room || !empty || !kept) throw new Error("no rooms");
    const people = { guestIds };
    expect((await rooming.board(rsvp, "put", id, `/${room}/people`, people)).status).toBe(200);
    for (const subject of [rsvp, PM]) {
      expect((await setStatus(subject, id, [room], "confirmed")).status).toBe(403);
    }
    // All of them, or none: one of these has nobody in it.
    expect((await setStatus(hospitality, id, [room, empty], "confirmed")).status).toBe(409);
    const said = await setStatus(hospitality, id, [room, kept], "confirmed");
    expect(said.body.data.rooms.map((each: RoomOnBoard) => each.status)).toEqual(
      Array(2).fill("confirmed"),
    );
    const statusAfter = async (subject: string, change: object) => {
      const res = await rooming.board(subject, "patch", id, `/${room}`, change);
      return res.body.data.rooms[0].status;
    };
    expect(await statusAfter(rsvp, { notes: "They land late" })).toBe("confirmed");
    expect(await statusAfter(hospitality, { extraBeds: 1 })).toBe("confirmed");
    expect(await statusAfter(rsvp, { extraBeds: 0 })).toBe("proposed");
    const heard = await rooming.suite.prisma.notification.count({
      where: {
        recipientId: rooming.hospitality.userId,
        ...{ entityId: id, templateKey: "rooms.look_again", channel: "in_app" },
      },
    });
    expect(heard).toBe(1);
  });

  it("is read and changed by whoever has the right, and by nobody else", async () => {
    const { id } = await rooming.hosted("Rights");
    const [room] = await rooming.rooms(id, ["1"]);
    const add = { ...EMPTY_ROOM, categoryId: rooming.double, numbers: ["2"] };
    expect((await rooming.board(HT, "get", id)).status).toBe(200);
    expect((await rooming.board(HT, "patch", id, `/${room?.id}`, { floor: "1" })).status).toBe(403);
    expect((await rooming.board(PM, "post", id, "", add)).status).toBe(403);
    expect((await rooming.board(PM, "patch", id, `/${room?.id}`, { floor: "1" })).status).toBe(200);
    expect((await rooming.board(FA, "get", id)).status).toBe(404);
    const creative = await rooming.suite.staff("rooming-cd", "creative", id);
    expect((await rooming.board(creative.subject, "get", id)).status).toBe(404);
    expect((await setStatus(rsvp, id, [room?.id ?? ""], "cancelled")).status).toBe(403);
    expect((await setStatus(hospitality, id, [room?.id ?? ""], "cancelled")).status).toBe(200);
    expect((await setStatus(hospitality, id, [room?.id ?? ""], "proposed")).status).toBe(409);
    await rooming.guestList(false);
    expect((await rooming.board(hospitality, "get", id)).status).toBe(404);
    await rooming.guestList(true);
  });

  it("keeps a hotel on the wedding, and keeps no free text in its history", async () => {
    const { id } = await rooming.hosted("History", 0);
    const { hotels } = (await rooming.on(PM, "get", id, "/places")).body.data;
    const [room] = await rooming.rooms(id, ["5"], {
      isApart: true,
      ...{ keptFor: "Savitri Kapoor", notes: "Needs a wheelchair" },
    });
    const off = await rooming.on(PM, "delete", id, `/hotels/${hotels[0].id}`);
    expect(off.status).toBe(409);
    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { entityType: "room_allocation", entityId: room?.id ?? "" },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.afterJson).toMatchObject({ number: "5", isKept: true, hasNotes: true });
    expect(JSON.stringify(events)).not.toMatch(/Savitri|wheelchair/);
  });
});
