import type { ClientHouseholdRooms, ClientRooms } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NIGHTS, startRooming, type RoomingSuite } from "./rooming-suite.js";
import type { Login } from "./weddings-suite.js";

/** Where a wedding's guests sleep, as its family reads it (CP-31, CP-32, D-385): numbers, and rooms that are confirmed. */
describe("A wedding's rooms, as its family reads them (e2e)", () => {
  let rooming: RoomingSuite;
  let riya: Login;
  let hospitality: string;
  let wedding: { readonly id: string; readonly sangeet: string };
  let kapoor: { readonly id: string; readonly guestIds: string[] };
  let iyer: { readonly id: string; readonly guestIds: string[] };

  const read = (subject: string, path = "", id = wedding.id) =>
    rooming.suite.call(subject, "get", `/projects/weddings/${id}/rooms${path}`);
  const numbers = async () => ((await read(riya.subject)).body.data as ClientRooms).numbers;
  const homeOf = async (id: string) =>
    (await read(riya.subject, `/households/${id}`)).body.data as ClientHouseholdRooms;
  const confirm = async (roomIds: (string | undefined)[]) => {
    const body = { roomIds, status: "confirmed" };
    const res = await rooming.board(hospitality, "post", wedding.id, "/status", body);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const putIn = async (roomId: string | undefined, guestIds: string[]) => {
    const path = `/${roomId}/people`;
    const res = await rooming.board(hospitality, "put", wedding.id, path, { guestIds });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };

  beforeAll(async () => {
    rooming = await startRooming("E2E-FamilyRooms");
    hospitality = rooming.hospitality.subject;
    wedding = await rooming.hosted("Rooms", 4);
    riya = await rooming.suite.family("riya", wedding.id);
    kapoor = await rooming.coming(wedding, "Kapoor family", ["Rohan", "Meera", "Aarush"]);
    iyer = await rooming.coming(wedding, "Iyer family", ["Lata"]);
    const { prisma } = rooming.suite;
    await prisma.guest.update({
      where: { id: kapoor.guestIds[1] ?? "" },
      data: { ageBand: "child" },
    });
  });
  afterAll(async () => rooming.suite.close());

  it("is nothing until AMPM shows the family its guests", async () => {
    expect(await numbers()).toBeNull();
    expect((await read(riya.subject, `/households/${kapoor.id}`)).status).toBe(404);
    await rooming.showFamily(wedding.id);
    expect(await numbers()).toMatchObject({ held: 4, given: 0, guests: 0, waiting: 4 });
  });

  it("counts rooms and people once a room is confirmed, children too", async () => {
    const [first, second, third] = await rooming.rooms(wedding.id, ["1", "2", "3"]);
    await putIn(first?.id, kapoor.guestIds.slice(0, 2));
    await putIn(second?.id, kapoor.guestIds.slice(2));
    await rooming.board(hospitality, "patch", wedding.id, `/${third?.id}`, {
      keptFor: "the couple",
    });
    expect(await numbers()).toMatchObject({ given: 0, guests: 0, waiting: 4 });
    expect(await homeOf(kapoor.id)).toEqual({ standing: "waiting", rooms: [] });

    await confirm([first?.id, third?.id]);
    expect(await numbers()).toEqual({
      held: 4,
      given: 2,
      guests: 2,
      children: 1,
      waiting: 2,
      elsewhere: 0,
      kinds: [{ hotel: expect.any(String), name: first?.category.name, held: 4, given: 2 }],
    });
    expect((await homeOf(kapoor.id)).standing).toBe("waiting");

    await confirm([second?.id]);
    const home = await homeOf(kapoor.id);
    expect(home.standing).toBe("given");
    expect(home.rooms.map(({ people }) => people).sort()).toEqual([["Aarush"], ["Rohan", "Meera"]]);
    expect(home.rooms[0]).toMatchObject({ kind: first?.category.name, ...NIGHTS });
    // No number, note or whom a room is kept for reaches the family.
    const all = JSON.stringify([await numbers(), home]);
    expect(all).not.toMatch(/number|wing|couple|notes/);
  });

  it("says who sleeps elsewhere, and that nobody of a home comes", async () => {
    const stay = { needsRoom: "no", wishes: "They have a flat nearby" };
    await rooming.board(hospitality, "put", wedding.id, `/homes/${iyer.id}`, stay);
    expect(await homeOf(iyer.id)).toEqual({ standing: "elsewhere", rooms: [] });
    expect(await numbers()).toMatchObject({ waiting: 0, elsewhere: 1 });
    await rooming.suite.prisma.guestFunctionAttendance.updateMany({
      where: { guestId: iyer.guestIds[0] ?? "" },
      data: { status: "not_attending" },
    });
    expect((await homeOf(iyer.id)).standing).toBe("nobody");
  });

  it("is theirs alone, and not there while the guests are switched off", async () => {
    const other = await rooming.hosted("Other");
    const theirs = await rooming.suite.family("other", other.id);
    expect((await read(theirs.subject)).status).toBe(404);
    expect((await read(theirs.subject, `/households/${kapoor.id}`)).status).toBe(404);
    expect((await read(hospitality)).status).toBe(404);
    await rooming.guestList(false);
    expect((await read(riya.subject)).status).toBe(404);
    await rooming.guestList(true);
  });
});
