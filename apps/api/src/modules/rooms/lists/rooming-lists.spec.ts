import { describe, expect, it } from "vitest";

import type { RoomOnBoard, RoomPerson } from "@ampm/core";

import { asStored, changesBetween, leftOutOf, listedRooms } from "./listed-rooms.js";
import { roomingListSheet } from "./rooming-list-sheet.js";
import type { RoomingListRow } from "./rooming-lists.repository.js";
import { toHotelList } from "./rooming-lists.view.js";

const HOTEL = { id: "0192f3a0-7d3e-7b1a-9c2f-00000000a001", name: "The Lake Pavilion" };
const uuidOf = (number: number): string =>
  `0192f3a0-7d3e-7b1a-9c2f-${String(number).padStart(12, "0")}`;

const person = (number: number, name: string, extra: Partial<RoomPerson> = {}): RoomPerson => ({
  guestId: uuidOf(100 + number),
  name,
  ageBand: "adult",
  household: { id: uuidOf(900), name: "Kapoor" },
  standing: "coming",
  ...extra,
});

const room = (number: number, extra: Partial<RoomOnBoard> = {}): RoomOnBoard => ({
  id: uuidOf(number),
  hotelId: HOTEL.id,
  category: { id: uuidOf(500), name: "Lake-view suite", sleeps: 3 },
  wing: "Lake wing",
  floor: "Second floor",
  number: String(210 + number),
  checkIn: "2027-02-11",
  checkOut: "2027-02-15",
  extraBeds: 1,
  isStepFree: true,
  isApart: false,
  keptFor: null,
  notes: "Allergic to lilies",
  status: "confirmed",
  people: [person(number, `Guest ${number}`)],
  ...extra,
});

const HERITAGE = { id: uuidOf(501), name: "Heritage room", sleeps: 2 };

const row = (id: number, rooms: readonly RoomOnBoard[], extra: Partial<RoomingListRow> = {}) => {
  const listed = listedRooms(rooms);
  const taker = { id: uuidOf(1), name: "Asha Nair" };
  return {
    id: uuidOf(700 + id),
    hotelId: HOTEL.id,
    rooms: asStored(listed),
    roomCount: listed.length,
    guestCount: listed.flatMap(({ people }) => people).length,
    takenAt: new Date(Date.UTC(2027, 0, id)),
    taker,
    givenTo: null,
    givenAt: null,
    giver: null,
    ...extra,
  } satisfies RoomingListRow;
};
const given = (id: number, rooms: readonly RoomOnBoard[]) =>
  row(id, rooms, {
    givenTo: "Reservations",
    givenAt: new Date(Date.UTC(2027, 0, id, 12)),
    giver: { id: uuidOf(1), name: "Asha Nair" },
  });

describe("the rooms of a hotel's list", () => {
  it("are the confirmed ones, by kind and by the name each is booked under", () => {
    const rooms = [
      room(1, { people: [person(1, "Rohan Kapoor"), person(2, "Meera Kapoor")] }),
      room(2, { category: HERITAGE, people: [person(3, "Lata Iyer")] }),
      room(3, { category: HERITAGE, people: [person(4, "Anil Rao")] }),
      room(4, { status: "proposed" }),
      room(5, { people: [], keptFor: "the couple" }),
    ];
    expect(listedRooms(rooms).map(({ people }) => people.map(({ name }) => name))).toEqual([
      ["Anil Rao"],
      ["Lata Iyer"],
      ["Rohan Kapoor", "Meera Kapoor"],
    ]);
    expect(leftOutOf(rooms)).toEqual({ unconfirmed: 1, kept: 1, leavers: 0 });
  });

  it("have nobody who said no or is off the guest list, but somebody who may still come", () => {
    const rooms = [
      room(1, {
        people: [
          person(1, "Rohan Kapoor", { standing: "not_coming" }),
          person(2, "Meera Kapoor", { standing: "maybe" }),
        ],
      }),
      room(2, { people: [person(3, "Uma Joshi", { standing: "gone" })] }),
    ];
    expect(listedRooms(rooms).map(({ people }) => people.map(({ name }) => name))).toEqual([
      ["Meera Kapoor"],
    ]);
    expect(leftOutOf(rooms).leavers).toBe(2);
  });
});

describe("the sheet for the hotel (AC-30.4)", () => {
  it("has names, dates and the kind of room, and nothing else of the board", () => {
    const people = [person(1, "Rohan Kapoor"), person(2, "Meera Kapoor", { ageBand: "infant" })];
    const { columns, rows } = roomingListSheet(listedRooms([room(1, { people, isApart: true })]));
    expect(columns.map(({ header }) => header)).toEqual([
      "Guests",
      "Room",
      "Arrives",
      "Leaves",
      "Nights",
    ]);
    expect(rows).toEqual([
      [
        "Rohan Kapoor, Meera Kapoor",
        "Lake-view suite",
        { day: "2027-02-11" },
        { day: "2027-02-15" },
        { count: 4 },
      ],
    ]);
  });
});

describe("what has changed since the hotel got its list", () => {
  const before = [room(1), room(2), room(3)];

  it("counts the rooms that came, went, or read otherwise", () => {
    const now = [
      room(1),
      room(2, { people: [person(2, "Guest 2"), person(9, "Lata Iyer")] }),
      room(4),
      room(5),
    ];
    const lists = [before, now].map((rooms) => asStored(listedRooms(rooms)));
    expect(changesBetween(lists[0] ?? [], lists[1] ?? [])).toEqual({
      added: 2,
      changed: 1,
      gone: 1,
    });
  });

  it("is nothing when only what the hotel never reads has changed", () => {
    const people = [person(1, "One"), person(2, "Two")];
    const then = asStored(listedRooms([room(1, { people })]));
    const now = asStored(
      listedRooms([
        room(1, { people: people.toReversed(), number: "999", notes: null, isApart: true }),
      ]),
    );
    expect(changesBetween(then, now)).toEqual({ added: 0, changed: 0, gone: 0 });
  });

  it("stands beside the lists the hotel got, the last first", () => {
    const list = toHotelList(HOTEL, [room(1), room(4)], [given(3, before), given(2, [room(1)])]);
    expect(list.given.map(({ givenAt }) => givenAt.slice(0, 10))).toEqual([
      "2027-01-03",
      "2027-01-02",
    ]);
    expect(list.since).toEqual({ added: 1, changed: 0, gone: 2 });
    expect(list.now).toEqual({ rooms: 2, guests: 2, apart: 0 });
    expect(list.taken).toBeNull();
  });

  it("knows a file that was taken and not given yet, and whether it is still right", () => {
    const rows = [row(4, [room(1)]), given(3, before)];
    const taken = (rooms: RoomOnBoard[]) => toHotelList(HOTEL, rooms, rows).taken;
    expect(taken([room(1)])).toMatchObject({ id: uuidOf(704), rooms: 1, isCurrent: true });
    expect(taken([room(1), room(2)])).toMatchObject({ isCurrent: false });
    expect(toHotelList(HOTEL, [], []).since).toBeNull();
  });
});
