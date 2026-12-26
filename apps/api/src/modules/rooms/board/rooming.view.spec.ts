import { describe, expect, it } from "vitest";

import type { RoomOnBoard } from "@ampm/core";

import type { RoomRow } from "./rooming.repository.js";
import { inBoardOrder, isSameRoom, toRoomOnBoard } from "./rooming.view.js";

type Guest = RoomRow["occupants"][number]["guest"];
const guest = (statuses: Guest["attendance"][number]["status"][], deletedAt: Date | null = null) =>
  ({
    id: "g",
    firstName: "Rohan",
    lastName: "Kapoor",
    ageBand: "adult",
    deletedAt,
    household: { id: "h", name: "Kapoor family" },
    attendance: statuses.map((status) => ({ status })),
  }) satisfies Guest;

const row = (person: Guest): RoomRow => ({
  id: "r",
  hotelId: "lake",
  wing: null,
  floor: null,
  roomNumber: "211",
  checkInDate: new Date("2027-02-11T00:00:00Z"),
  checkOutDate: new Date("2027-02-14T00:00:00Z"),
  extraBeds: 0,
  isStepFree: false,
  isApart: false,
  keptFor: null,
  notes: null,
  status: "proposed",
  checkedInAt: null,
  checkedOutAt: null,
  category: { id: "suite", name: "Suite", maxOccupancy: 3 },
  occupants: [{ guest: person }],
});

const standing = (person: Guest, readsAnswers = true) =>
  toRoomOnBoard(row(person), readsAnswers).people[0]?.standing;

describe("whether somebody in a room still comes", () => {
  it("does as soon as they come to one thing", () => {
    expect(standing(guest(["not_attending", "attending"]))).toBe("coming");
  });

  it("does not when they said no to all they are asked to", () => {
    expect(standing(guest(["not_attending", "not_attending"]))).toBe("not_coming");
  });

  it("may while something is not answered, or they are asked to nothing yet", () => {
    expect(standing(guest(["not_attending", "no_response"]))).toBe("maybe");
    expect(standing(guest(["tentative"]))).toBe("maybe");
    expect(standing(guest([]))).toBe("maybe");
  });

  it("is not told to a reader who may not see the answers; that they left the list is", () => {
    expect(standing(guest(["attending"]), false)).toBeNull();
    expect(standing(guest(["attending"], new Date()), false)).toBe("gone");
  });
});

describe("since when a room's guests are there", () => {
  it("is said once they are, and is on no room before", () => {
    const room = row(guest(["attending"]));
    expect(toRoomOnBoard(room, true)).not.toHaveProperty("checkedInAt");
    const checkedInAt = new Date("2027-02-11T09:30:00.000Z");
    const here = toRoomOnBoard({ ...room, status: "checked_in", checkedInAt }, true);
    expect(here).toMatchObject({ checkedInAt: "2027-02-11T09:30:00.000Z" });
    expect(here).not.toHaveProperty("checkedOutAt");
  });
});

describe("inBoardOrder", () => {
  const room = (id: string, place: Partial<RoomOnBoard>): RoomOnBoard => ({
    ...toRoomOnBoard(row(guest([])), true),
    id,
    ...place,
  });

  it("goes by hotel, wing, floor and number, and puts what is not known last", () => {
    const rooms = [
      room("no number", { wing: "Lake", floor: "1", number: null }),
      room("fort", { hotelId: "fort", number: "1" }),
      room("12", { wing: "Lake", floor: "1", number: "12" }),
      room("no wing", { number: "1" }),
      room("9", { wing: "Lake", floor: "1", number: "9" }),
    ];
    expect(inBoardOrder(rooms, ["lake", "fort"]).map(({ id }) => id)).toEqual([
      "9",
      "12",
      "no number",
      "no wing",
      "fort",
    ]);
  });
});

describe("isSameRoom", () => {
  const nights = { checkIn: "2027-02-11", checkOut: "2027-02-13" };
  const room = { hotelId: "lake", wing: "Lake", number: "12a", ...nights };

  it("knows a number however it is written, and only on a night they share", () => {
    expect(isSameRoom(room, { ...room, wing: "lake", number: "12A" })).toBe(true);
    expect(isSameRoom(room, { ...room, checkIn: "2027-02-13", checkOut: "2027-02-14" })).toBe(
      false,
    );
    expect(isSameRoom(room, { ...room, hotelId: "fort" })).toBe(false);
  });

  it("never takes two rooms without a number for one", () => {
    expect(isSameRoom({ ...room, number: null }, { ...room, number: null })).toBe(false);
  });
});
