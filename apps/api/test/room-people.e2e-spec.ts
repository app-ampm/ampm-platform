import type { HomesWithoutRoomPage, RoomOnBoard } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { RoomDrops } from "../src/modules/rooms/board/room-drops.service.js";
import { NOBODY } from "./functions-suite.js";
import { NIGHTS, startRooming, type RoomingSuite } from "./rooming-suite.js";
import { YEAR } from "./weddings-suite.js";

const PM = "local:pm";
const HT = "local:ht";

/** Who sleeps in which room, who has none yet, and who had one and no longer comes (TW-55, AC-11.2, D-383). */
describe("People in rooms (e2e)", () => {
  let rooming: RoomingSuite;
  let rsvp: string;

  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const put = (projectId: string, roomId: string, guestIds: string[], isMove?: boolean) =>
    rooming.board(rsvp, "put", projectId, `/${roomId}/people`, {
      guestIds,
      ...(isMove === undefined ? {} : { isMove }),
    });
  const namesIn = (room: RoomOnBoard | undefined) => room?.people.map(({ name }) => name);
  const waiting = async (projectId: string, query = ""): Promise<HomesWithoutRoomPage> =>
    (await rooming.board(rsvp, "get", projectId, `/waiting${query}`)).body.data;
  const roomIds = async (projectId: string, numbers: string[], extra = {}): Promise<string[]> =>
    (await rooming.rooms(projectId, numbers, extra)).map(({ id }) => id);

  beforeAll(async () => {
    rooming = await startRooming("E2E-RoomPeople");
    rsvp = rooming.rsvp.subject;
  });
  afterAll(async () => rooming.suite.close());

  it("are put in whole, the one it is booked under first, with whether each still comes", async () => {
    const wedding = await rooming.hosted("Placed");
    const { guestIds } = await rooming.coming(wedding, "Sethi family", ["Rohan", "Meera"]);
    const [room = ""] = await roomIds(wedding.id, ["211"]);
    const res = await put(wedding.id, room, [...guestIds].reverse());
    expect(res.status).toBe(200);
    expect(namesIn(res.body.data.rooms[0])).toEqual(["Meera", "Rohan"]);
    const [seen] = (await rooming.read(wedding.id)).rooms;
    expect(seen?.people[0]).toEqual({
      guestId: guestIds[1],
      name: "Meera",
      ageBand: "adult",
      household: { id: expect.any(String), name: "Sethi family" },
      standing: "coming",
    });
    // The Hotel team reads who is in a room, and nothing of what they answered.
    const [forHotels] = (await rooming.read(wedding.id, HT)).rooms;
    expect(forHotels?.people.map(({ standing }) => standing)).toEqual([null, null]);
    expect((await rooming.board(HT, "get", wedding.id, "/waiting")).status).toBe(403);
  });

  it("are named after the one it is booked under as their household has them", async () => {
    const wedding = await rooming.hosted("In order");
    const names = ["Rohan", "Meera", "Anil", "Tara"];
    const { guestIds } = await rooming.coming(wedding, "Sethi family", names);
    const [room = ""] = await roomIds(wedding.id, ["212"], { extraBeds: 2 });
    const [rohan, meera, anil, tara] = guestIds as [string, string, string, string];
    const res = await put(wedding.id, room, [anil, tara, meera, rohan]);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(namesIn(res.body.data.rooms[0])).toEqual(["Anil", "Rohan", "Meera", "Tara"]);
  });

  it("are no more than the beds, where a baby takes none", async () => {
    const wedding = await rooming.hosted("Beds");
    const { guestIds } = await rooming.coming(wedding, "Rao family", ["A", "B", "C"]);
    const [room = ""] = await roomIds(wedding.id, ["1"]);
    const refused = await put(wedding.id, room, guestIds);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("3 people need a bed and the room has 2");
    await rooming.board(rsvp, "patch", wedding.id, `/${room}`, { extraBeds: 1 });
    expect((await put(wedding.id, room, guestIds)).status).toBe(200);
    const fewer = await rooming.board(rsvp, "patch", wedding.id, `/${room}`, { extraBeds: 0 });
    expect(fewer.status).toBe(409);
    const { prisma } = rooming.suite;
    await prisma.guest.update({ where: { id: guestIds[2] ?? "" }, data: { ageBand: "infant" } });
    expect(
      (await rooming.board(rsvp, "patch", wedding.id, `/${room}`, { extraBeds: 0 })).status,
    ).toBe(200);
  });

  it("have one room a night: they leave the other only when somebody says that they move", async () => {
    const wedding = await rooming.hosted("Moved");
    const { guestIds } = await rooming.coming(wedding, "Iyer family", ["Kavya", "Lakshmi"]);
    const [kavya = "", lakshmi = ""] = guestIds;
    const [one = "", two = ""] = await roomIds(wedding.id, ["1", "2"]);
    await put(wedding.id, one, guestIds);
    const refused = await put(wedding.id, two, [kavya]);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toBe("Kavya has room 1 on one of these nights");
    const moved = await put(wedding.id, two, [kavya], true);
    expect(moved.body.data.rooms).toHaveLength(2);
    const byNumber = async (number: string) =>
      (await rooming.read(wedding.id)).rooms.find((room) => room.number === number);
    expect(namesIn(await byNumber("1"))).toEqual(["Lakshmi"]);
    expect(namesIn(await byNumber("2"))).toEqual(["Kavya"]);
    // On other nights they may have another: they leave this one on the morning they come to it.
    const last = { checkIn: `${YEAR}-11-21`, checkOut: `${YEAR}-11-22` };
    const [third = ""] = await roomIds(wedding.id, ["3"], last);
    expect((await put(wedding.id, third, [lakshmi])).status).toBe(409);
    const until = { checkOut: last.checkIn };
    await rooming.board(rsvp, "patch", wedding.id, `/${one}`, until);
    expect((await put(wedding.id, third, [lakshmi])).status).toBe(200);
    // So the first room cannot be made longer again.
    const longer = { checkOut: last.checkOut };
    const both = await rooming.board(rsvp, "patch", wedding.id, `/${one}`, longer);
    expect(messageOf(both)).toBe("Lakshmi has another room on one of these nights");
  });

  it("are guests of the wedding, and are not put in a room that is kept back", async () => {
    const wedding = await rooming.hosted("Refused");
    const other = await rooming.hosted("Refused too");
    const { guestIds } = await rooming.coming(wedding, "Mehta", ["Dev"]);
    const theirs = await rooming.coming(other, "Mehta", ["Dev"]);
    const [room = ""] = await roomIds(wedding.id, ["1"]);
    const [kept = ""] = await roomIds(wedding.id, ["2"], { keptFor: "the couple" });
    expect((await put(wedding.id, room, theirs.guestIds)).status).toBe(404);
    expect((await put(wedding.id, NOBODY, guestIds)).status).toBe(404);
    expect((await put(wedding.id, kept, guestIds)).status).toBe(409);
    await put(wedding.id, room, guestIds);
    const keep = await rooming.board(rsvp, "patch", wedding.id, `/${room}`, { keptFor: "Dev" });
    expect(keep.body.error.details[0].path).toBe("keptFor");
  });

  it("who come before their room starts are named, to whoever reads how they travel (D-396)", async () => {
    const wedding = await rooming.hosted("Early");
    const { id } = wedding;
    const { id: householdId, guestIds } = await rooming.coming(wedding, "Rao", ["Vikram", "Nisha"]);
    const [roomId = ""] = await roomIds(id, ["211"]);
    expect((await put(id, roomId, guestIds)).status).toBe(200);
    const day = `${YEAR}-11-18`;
    const told = await rooming.on(rsvp, "post", id, "/travel", {
      ...{ householdId, guestIds: guestIds.slice(0, 1), direction: "arrival", mode: "road" },
      ...{ number: null, from: null, to: null, date: day, time: null, needsPickup: false },
      notes: null,
    });
    expect(told.status, JSON.stringify(told.body)).toBe(201);
    const early = { roomId, guestId: guestIds[0], end: "comes_before", day };
    expect((await rooming.read(id)).daysWithoutRoom).toEqual([early]);
    expect((await rooming.read(id, HT)).daysWithoutRoom).toEqual([]);

    expect((await rooming.hold(id, { checkIn: day, checkOut: NIGHTS.checkIn })).status).toBe(201);
    const longer = await rooming.board(rsvp, "patch", id, `/${roomId}`, { checkIn: day });
    expect(longer.status, JSON.stringify(longer.body)).toBe(200);
    expect((await rooming.read(id)).daysWithoutRoom).toEqual([]);
  });

  it("who come and have no room are listed by home, until they have one or need none", async () => {
    const wedding = await rooming.hosted("Waiting");
    const rao = await rooming.coming(wedding, "Rao family", ["Vikram", "Nisha"]);
    const mehta = await rooming.coming(wedding, "Mehta", ["Dev"]);
    // One who has not answered is not waited for.
    const silent = await rooming.household(wedding.id, { name: "Silent" });
    await rooming.answer(wedding.id, silent.guests[0]?.id ?? "", wedding.sangeet, "no_response");
    const names = (page: HomesWithoutRoomPage) => page.items.map((home) => home.household.name);
    const all = await waiting(wedding.id);
    expect(names(all)).toEqual(["Mehta", "Rao family"]);
    expect(all.counts).toEqual({ guests: 3, notNeeded: 0 });
    expect(names(await waiting(wedding.id, "?search=nisha"))).toEqual(["Rao family"]);
    const first = await waiting(wedding.id, "?limit=1");
    expect(names(first)).toEqual(["Mehta"]);
    expect(names(await waiting(wedding.id, `?limit=1&cursor=${first.nextCursor}`))).toEqual([
      "Rao family",
    ]);

    const said = await rooming.board(rsvp, "put", wedding.id, `/homes/${mehta.id}`, {
      needsRoom: "no",
      wishes: " Stays with his aunt ",
    });
    expect(said.body.data).toMatchObject({ needsRoom: "no", wishes: "Stays with his aunt" });
    const [room = ""] = await roomIds(wedding.id, ["1"]);
    await put(wedding.id, room, [rao.guestIds[0] ?? ""]);
    const left = await waiting(wedding.id);
    expect(left.items.map(({ people }) => people.map(({ name }) => name))).toEqual([["Nisha"]]);
    expect(left.counts).toEqual({ guests: 1, notNeeded: 1 });
    expect((await waiting(wedding.id, "?show=not_needed")).items[0]).toMatchObject({
      household: { name: "Mehta" },
      wishes: "Stays with his aunt",
    });
    const home = (await rooming.board(rsvp, "get", wedding.id, `/homes/${rao.id}`)).body.data;
    expect(home).toMatchObject({ needsRoom: "unknown", wishes: null, rooms: [{ number: "1" }] });
    expect((await rooming.board(rsvp, "get", wedding.id, `/homes/${NOBODY}`)).status).toBe(404);
    const events = await rooming.suite.prisma.auditEvent.findMany({
      where: { entityType: "household_stay", entityId: mehta.id },
    });
    expect(JSON.stringify(events)).not.toContain("aunt");
  });

  it("AC-11.2: one who no longer comes is flagged, and the hospitality team hears it once", async () => {
    const { prisma, app } = rooming.suite;
    const wedding = await rooming.hosted("Dropped");
    const home = await rooming.coming(wedding, "Sethi family", ["Rohan", "Meera"]);
    const [rohan = "", meera = ""] = home.guestIds;
    const [room = ""] = await roomIds(wedding.id, ["211"]);
    await put(wedding.id, room, home.guestIds);
    await rooming.board(rooming.hospitality.subject, "post", wedding.id, "/status", {
      ...{ roomIds: [room], status: "confirmed" },
    });
    const reply = (guestId: string, status: string) =>
      rooming.on(rsvp, "post", wedding.id, `/households/${home.id}/replies`, {
        channel: "phone",
        answers: [{ guestId, functionId: wedding.sangeet, status }],
      });
    const run = () => app.get(RoomDrops).run();
    const heard = (recipientId = rooming.hospitality.userId) =>
      prisma.notification.count({
        where: {
          recipientId,
          ...{ entityId: wedding.id, templateKey: "rooms.look_again", channel: "in_app" },
        },
      });
    const standings = async () =>
      (await rooming.read(wedding.id)).rooms[0]?.people.map(({ standing }) => standing);
    await run();
    expect(await heard()).toBe(0);
    expect((await reply(rohan, "not_attending")).status).toBe(201);
    expect(await standings()).toEqual(["not_coming", "coming"]);
    await run();
    await run();
    expect(await heard()).toBe(1);
    expect(await heard(await rooming.suite.userId(PM))).toBe(0);
    // Putting the other first, or one more in, is no news of the one who is known not to come.
    expect((await put(wedding.id, room, [meera, rohan])).status).toBe(200);
    expect(await standings()).toEqual(["coming", "not_coming"]);
    expect((await put(wedding.id, room, home.guestIds)).status).toBe(200);
    await run();
    // The two changes of a confirmed room are the team's own news, told once an hour.
    expect(await heard()).toBe(1);
    // They come after all, and then not: that is news again.
    await reply(rohan, "attending");
    await run();
    await reply(rohan, "not_attending");
    await run();
    expect(await heard()).toBe(2);
    // Somebody who is taken off the list stays in the room for the team to see.
    expect((await rooming.on(rsvp, "delete", wedding.id, `/guests/${meera}`)).status).toBe(200);
    await run();
    expect(await heard()).toBe(3);
    expect(await standings()).toEqual(["not_coming", "gone"]);
    // Nobody is told while AMPM has the guest list switched off.
    await prisma.roomAllocationOccupant.updateMany({
      where: { projectId: wedding.id },
      data: { droppedToldAt: null },
    });
    await rooming.guestList(false);
    await run();
    expect(await heard()).toBe(3);
    await rooming.guestList(true);
  });
});
