import { addDays, type RoomDeskInput, type RoomOnBoard } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { RoomingRecord } from "../src/modules/rooms/board/rooming.record.js";
import { auditsOf } from "./functions-suite.js";
import { SA, startIdentity, TODAY, type IdentitySuite } from "./identity-suite.js";
import type { RoomingSuite } from "./rooming-suite.js";

const PM = "local:pm";
const HT = "local:ht";
const FLAGS = "/admin/configurations/feature.flags";

/** A room at the hotel's desk (TW-55, TW-56, D-423): its guests get the key, and give it back. */
describe("A room at the hotel's desk (e2e)", () => {
  let identity: IdentitySuite;
  let rooming: RoomingSuite;
  let hospitality: string;
  let id: string;
  let roomId: string;
  let guestIds: string[];

  const weddingDay = async (on: boolean) => {
    const value = { weddings: true, guests: true, ...(on ? { wedding_day: true } : {}) };
    expect((await rooming.suite.call(SA, "put", FLAGS, { value })).status).toBe(200);
  };
  const messageOf = (res: { body: { error?: { message: string } } }) => res.body.error?.message;
  const move = (subject: string, body: RoomDeskInput, of = roomId) =>
    rooming.board(subject, "put", id, `/${of}/desk`, body);
  const give = (body: Partial<RoomDeskInput> = {}, subject = hospitality) =>
    move(subject, { status: "checked_in", seen: "confirmed", ...body });
  const isOn = async (): Promise<RoomOnBoard | undefined> =>
    (await rooming.read(id)).rooms.find((room) => room.id === roomId);
  const opens = (day: string) =>
    rooming.suite.prisma.roomAllocation.updateMany({
      where: { projectId: id },
      data: { checkInDate: new Date(day), checkOutDate: new Date(addDays(day, 2)) },
    });

  beforeAll(async () => {
    identity = await startIdentity("E2E-Desk");
    rooming = identity.rooming;
    hospitality = rooming.hospitality.subject;
    await weddingDay(true);
  });
  afterAll(async () => identity.close());

  /** A confirmed room without a number that opens today, with two in it. */
  beforeEach(async () => {
    const wedding = await rooming.hosted(`Desk ${Math.random().toString(36).slice(2, 8)}`);
    id = wedding.id;
    ({ guestIds } = await rooming.coming(wedding, "Kapoor", ["Rohan", "Meera"]));
    const [room] = await rooming.rooms(id, [""], { isApart: true });
    roomId = room?.id ?? "";
    await rooming.board(rooming.rsvp.subject, "put", id, `/${roomId}/people`, { guestIds });
    const confirmed = { roomIds: [roomId], status: "confirmed" };
    expect((await rooming.board(hospitality, "post", id, "/status", confirmed)).status).toBe(200);
    await opens(TODAY);
  });

  it("is checked in with the number the hotel gives, and out again, each at its time", async () => {
    const came = await give({ number: " 214 " });
    expect(came.status, JSON.stringify(came.body)).toBe(200);
    const [here] = came.body.data.rooms as RoomOnBoard[];
    expect(here).toMatchObject({ status: "checked_in", number: "214" });
    expect(here?.checkedInAt).toBeDefined();
    expect(here?.checkedOutAt).toBeUndefined();
    const left = await move(hospitality, { status: "checked_out", seen: "checked_in" });
    expect(left.body.data.rooms[0]).toMatchObject({
      status: "checked_out",
      number: "214",
      checkedInAt: here?.checkedInAt,
      checkedOutAt: expect.any(String),
    });
    expect((await auditsOf(rooming.suite, roomId)).slice(-2)).toMatchObject([
      { beforeJson: { status: "confirmed", number: null }, afterJson: { status: "checked_in" } },
      { beforeJson: { status: "checked_in" }, afterJson: { status: "checked_out" } },
    ]);
  });

  it("is put back when either was pressed by mistake, and keeps since when they are there", async () => {
    await give({ number: "214" });
    const before = await isOn();
    await move(hospitality, { status: "checked_out", seen: "checked_in" });
    const back = await move(hospitality, { status: "checked_in", seen: "checked_out" });
    expect(back.body.data.rooms[0]).toEqual(before);
    const none = await move(hospitality, { status: "confirmed", seen: "checked_in" });
    expect(none.body.data.rooms[0]).toMatchObject({ status: "confirmed", number: "214" });
    expect(none.body.data.rooms[0].checkedInAt).toBeUndefined();
  });

  it("is given out from its first night to its last morning, and never to nobody", async () => {
    await opens(addDays(TODAY, 1));
    expect(messageOf(await give())).toContain("This room is theirs from");
    await opens(addDays(TODAY, -3));
    expect(messageOf(await give())).toBe("Their nights in this room are over");
    await opens(addDays(TODAY, -2));
    expect((await give()).status).toBe(200);
    await move(hospitality, { status: "confirmed", seen: "checked_in" });
    await rooming.suite.prisma.roomAllocationOccupant.deleteMany({
      where: { roomAllocationId: roomId },
    });
    expect(messageOf(await give())).toBe("Nobody is in this room yet");
  });

  it("refuses a number another room of the hotel has, and what somebody else moved meanwhile", async () => {
    await rooming.rooms(id, ["214"], {
      checkIn: TODAY,
      checkOut: addDays(TODAY, 1),
      isApart: true,
    });
    const taken = await give({ number: "214" });
    expect(taken.status).toBe(400);
    expect(taken.body.error.details[0]).toMatchObject({ path: "number" });
    expect((await isOn())?.status).toBe("confirmed");
    expect((await give({ number: "215" })).status).toBe(200);
    expect((await give({ number: "216" })).status).toBe(409);
    expect((await isOn())?.number).toBe("215");
    // Nothing goes from the key straight to having left.
    expect((await move(hospitality, { status: "checked_out", seen: "confirmed" })).status).toBe(
      409,
    );
  });

  it("is not changed, emptied or taken off the board while its guests are there", async () => {
    await give({ number: "214" });
    const rsvp = rooming.rsvp.subject;
    const answers = [
      await rooming.board(rsvp, "patch", id, `/${roomId}`, { number: "215" }),
      await rooming.board(rsvp, "put", id, `/${roomId}/people`, { guestIds: [] }),
      await rooming.board(hospitality, "post", id, "/status", {
        roomIds: [roomId],
        status: "cancelled",
      }),
      // The board's own way to `confirmed` is not the desk's way back.
      await rooming.board(hospitality, "post", id, "/status", {
        roomIds: [roomId],
        status: "confirmed",
      }),
    ];
    expect(answers.map(({ status }) => status)).toEqual([409, 409, 409, 409]);
    expect(await isOn()).toMatchObject({ status: "checked_in", number: "214" });
  });

  it("is the hospitality team's and the Super Admin's to say, on their own wedding", async () => {
    expect((await give({}, PM)).status).toBe(403);
    expect((await give({}, rooming.rsvp.subject)).status).toBe(403);
    expect((await give({}, HT)).status).toBe(403);
    expect((await give({}, "local:fa")).status).toBe(404);
    const other = await rooming.hosted("Desk elsewhere");
    const [strange] = await rooming.rooms(other.id, ["9"]);
    const body = { status: "checked_in", seen: "confirmed" } as const;
    expect((await move(hospitality, body, strange?.id)).status).toBe(404);
    expect((await give({}, SA)).status).toBe(200);
  });

  it("is told to the guest who asks what AMPM holds of them", async () => {
    await give({ number: "214" });
    const householdId = (
      await rooming.suite.prisma.guest.findFirstOrThrow({
        where: { id: guestIds[0] ?? "" },
        select: { familyGroupId: true },
      })
    ).familyGroupId;
    const at = { projectId: id, guestId: guestIds[0] ?? "", householdId };
    const { parts } = await rooming.suite.app.get(RoomingRecord).held(at);
    const facts = parts.flatMap((part) => part.facts);
    expect(facts.at(-1)?.label).toContain("room 214");
    expect(facts.at(-1)?.value).toContain("You came to it on");
  });

  it("does not exist while the wedding day is switched off", async () => {
    await weddingDay(false);
    expect((await give()).status).toBe(404);
    await weddingDay(true);
  });
});
