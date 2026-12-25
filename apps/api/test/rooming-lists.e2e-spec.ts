import type { HotelRoomingList, RoomOnBoard } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readWorkbook } from "../src/common/workbook/testing/read-workbook.js";
import { NOBODY } from "./functions-suite.js";
import { NIGHTS, startRooming, type RoomingSuite } from "./rooming-suite.js";

/** The list each hotel gets of who sleeps in its rooms (TW-55, AC-30.4, D-385), and that it has it. */
describe("The rooming list for a hotel (e2e)", () => {
  let rooming: RoomingSuite;
  let hospitality: string;
  let id: string;
  let sangeet: string;
  let hotelId: string;
  let home: { readonly id: string; readonly guestIds: string[] };
  let rooms: RoomOnBoard[];

  const lists = (subject: string, projectId = id) =>
    rooming.on(subject, "get", projectId, "/rooming-lists");
  const take = (subject: string, projectId = id, hotel = hotelId) =>
    rooming.on(subject, "post", projectId, "/rooming-lists", { hotelId: hotel });
  const give = (subject: string, listId: string, projectId = id, givenTo = "Reservations") =>
    rooming.on(subject, "post", projectId, `/rooming-lists/${listId}/given`, { givenTo });
  const lake = async (): Promise<HotelRoomingList> => {
    const { hotels } = (await lists(hospitality)).body.data;
    expect(hotels).toHaveLength(1);
    return hotels[0];
  };
  const putIn = async (room: RoomOnBoard | undefined, guestIds: string[], isConfirmed = true) => {
    const path = `/${room?.id}`;
    const put = await rooming.board(hospitality, "put", id, `${path}/people`, {
      guestIds,
      isMove: true,
    });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    if (!isConfirmed) return;
    const body = { roomIds: [room?.id], status: "confirmed" };
    expect((await rooming.board(hospitality, "post", id, "/status", body)).status).toBe(200);
  };
  const logged = (action: "export" | "update") =>
    rooming.suite.prisma.auditEvent.findMany({
      where: { projectId: id, action, entityType: "rooming_list" },
      orderBy: { id: "desc" },
    });

  beforeAll(async () => {
    rooming = await startRooming("E2E-RoomingLists");
    hospitality = rooming.hospitality.subject;
    const wedding = await rooming.hosted("Listed");
    ({ id, sangeet } = wedding);
    home = await rooming.coming(wedding, "Kapoor family", ["Rohan", "Meera", "Anil"]);
    rooms = await rooming.rooms(id, ["211", "212", "213"], { notes: "Allergic to lilies" });
    hotelId = rooms[0]?.hotelId ?? "";
  });
  afterAll(async () => rooming.suite.close());

  it("AC-30.4: is taken by the hospitality team with names, dates and kinds of room alone, and is in the log", async () => {
    // Nobody has said yes to a room yet.
    await putIn(rooms[0], home.guestIds.slice(0, 2), false);
    expect((await take(hospitality)).status).toBe(409);
    expect(await lake()).toMatchObject({
      now: { rooms: 0, guests: 0 },
      leftOut: { unconfirmed: 1, kept: 0, leavers: 0 },
      taken: null,
      given: [],
      since: null,
    });

    await putIn(rooms[0], home.guestIds.slice(0, 2));
    const res = await take(hospitality);
    expect(res.status).toBe(201);
    const { fileName, workbook, rowCount, listId } = res.body.data;
    expect(fileName).toMatch(/-rooms-the-lake-pavilion-\d{4}-\d\d-\d\d\.xlsx$/);
    expect(rowCount).toBe(1);
    const [sheet] = await readWorkbook(Buffer.from(workbook, "base64"));
    expect(sheet?.columns).toEqual(["Guests", "Room", "Arrives", "Leaves", "Nights"]);
    expect(sheet?.rows).toEqual([
      {
        Guests: "Rohan, Meera",
        Room: rooms[0]?.category.name,
        Arrives: NIGHTS.checkIn,
        Leaves: NIGHTS.checkOut,
        Nights: "3",
      },
    ]);
    // The number, the wing, the notes and the household are the team's own.
    expect(JSON.stringify(sheet?.rows)).not.toMatch(/211|lilies|Kapoor|adult/);

    const [event] = await logged("export");
    expect(event).toMatchObject({ entityId: listId, actorUserId: rooming.hospitality.userId });
    expect(event?.afterJson).toEqual({ hotelId, rowCount: 1, guests: 2 });
    // It is kept by id alone, so that a guest who is erased is in no list.
    const kept = await rooming.suite.prisma.roomingList.findUniqueOrThrow({
      where: { id: listId },
    });
    expect(JSON.stringify(kept.rooms)).not.toContain("Rohan");
    expect(kept.rooms).toEqual([
      {
        roomId: rooms[0]?.id,
        categoryId: rooming.double,
        ...NIGHTS,
        guestIds: home.guestIds.slice(0, 2).sort(),
      },
    ]);
  });

  it("is written down as given, once, with who has it, and by whom", async () => {
    const { taken } = await lake();
    expect(taken).toMatchObject({ rooms: 1, guests: 2, isCurrent: true });
    const listId = taken?.id ?? "";
    expect((await give(hospitality, listId, id, " ")).status).toBe(400);
    const res = await give(hospitality, listId, id, " The Lake Pavilion, reservations ");
    expect(res.status).toBe(200);
    const [hotel] = res.body.data.hotels as HotelRoomingList[];
    expect(hotel).toMatchObject({ taken: null, since: { added: 0, changed: 0, gone: 0 } });
    expect(hotel?.given).toHaveLength(1);
    expect(hotel?.given[0]).toMatchObject({
      id: listId,
      givenTo: "The Lake Pavilion, reservations",
      givenBy: { id: rooming.hospitality.userId },
    });
    expect((await give(hospitality, listId)).status).toBe(409);
    expect(await logged("update")).toHaveLength(1);
  });

  it("stays as it was given, with what has changed in the rooms since", async () => {
    await putIn(rooms[1], home.guestIds.slice(2));
    const [first] = (await lake()).given;
    expect(first).toMatchObject({ rooms: 1, guests: 2 });
    expect((await lake()).since).toEqual({ added: 1, changed: 0, gone: 0 });

    // Somebody of the first room says no: they are not on the next list, and the hotel's is out of date.
    await rooming.suite.prisma.guestFunctionAttendance.updateMany({
      where: { guestId: home.guestIds[0] ?? "", functionId: sangeet },
      data: { status: "not_attending" },
    });
    const after = await lake();
    expect(after.since).toEqual({ added: 1, changed: 1, gone: 0 });
    expect(after.now).toEqual({ rooms: 2, guests: 2, apart: 0 });
    expect(after.leftOut).toEqual({ unconfirmed: 0, kept: 0, leavers: 1 });

    expect((await take(hospitality)).status).toBe(201);
    expect((await lake()).taken).toMatchObject({ rooms: 2, guests: 2, isCurrent: true });
    // They get another room, and the hotel reads the same.
    await putIn(rooms[2], home.guestIds.slice(0, 1));
    expect((await lake()).taken).toMatchObject({ isCurrent: true });
    const booked = { roomIds: [rooms[1]?.id], status: "cancelled" };
    expect((await rooming.board(hospitality, "post", id, "/status", booked)).status).toBe(200);
    expect((await lake()).taken).toMatchObject({ isCurrent: false });
  });

  it("is read by the RSVP team and the Project Manager, and taken by neither", async () => {
    const taken = (await lake()).taken?.id ?? "";
    for (const subject of [rooming.rsvp.subject, "local:pm"]) {
      expect((await lists(subject)).status, subject).toBe(200);
      expect((await take(subject)).status, subject).toBe(403);
      expect((await give(subject, taken)).status, subject).toBe(403);
    }
    expect((await lists("local:admin")).status).toBe(200);
    expect((await take("local:admin")).status).toBe(201);
    for (const subject of ["local:ht", "local:fa"]) {
      expect((await lists(subject)).status, subject).toBe(404);
      expect((await take(subject)).status, subject).toBe(404);
    }
  });

  it("is only of the wedding's own hotels and lists, and of a wedding they are on", async () => {
    const other = await rooming.hosted("Another");
    const taken = (await lake()).taken?.id ?? "";
    expect((await take(hospitality, id, NOBODY)).status).toBe(404);
    expect((await give(hospitality, taken, other.id)).status).toBe(404);
    expect((await give(hospitality, NOBODY)).status).toBe(404);
    expect((await lists(hospitality, other.id)).body.data).toEqual({ hotels: [] });
    const without = await rooming.wedding("Not theirs");
    expect((await lists(hospitality, without)).status).toBe(404);
    expect((await take(hospitality, without)).status).toBe(404);
  });

  it("is not there while the guests are switched off, and of a closed wedding is only read", async () => {
    await rooming.guestList(false);
    expect((await lists(hospitality)).status).toBe(404);
    expect((await take(hospitality)).status).toBe(404);
    await rooming.guestList(true);
    const { prisma } = rooming.suite;
    await prisma.weddingProject.update({ where: { id }, data: { status: "closed" } });
    expect((await lists(hospitality)).status).toBe(200);
    expect((await take(hospitality)).status).toBe(409);
  });
});
