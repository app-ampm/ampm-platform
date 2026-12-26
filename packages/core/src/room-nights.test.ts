import { describe, expect, it } from "vitest";

import { fullestNight, isDeskOpen, nightsOf, roomsKept, type CountedRooms } from "./room-nights";

const held = (extra: Partial<CountedRooms> = {}): CountedRooms => ({
  checkIn: "2027-02-12",
  checkOut: "2027-02-15",
  rooms: 40,
  roomsGivenBack: 0,
  category: { sleeps: 3 },
  ...extra,
});

describe("rooms by the night", () => {
  it("counts the nights between the days, across a month and in a leap year", () => {
    expect(nightsOf(held())).toBe(3);
    expect(nightsOf({ checkIn: "2028-02-28", checkOut: "2028-03-01" })).toBe(2);
    expect(nightsOf({ checkIn: "2027-02-12", checkOut: "2027-02-12" })).toBe(0);
  });

  it("leaves out those that were given back", () => {
    expect(roomsKept(held({ roomsGivenBack: 15 }))).toBe(25);
  });

  it("has the desk give out a room from the first night to the last morning (D-423)", () => {
    const stay = { checkIn: "2027-02-12", checkOut: "2027-02-14" };
    const days = ["2027-02-11", "2027-02-12", "2027-02-13", "2027-02-14", "2027-02-15"];
    expect(days.map((day) => isDeskOpen(stay, day))).toEqual([false, true, true, true, false]);
  });

  it("finds the fullest night: one night's rooms after another's are not more rooms", () => {
    const friday = held({ checkOut: "2027-02-13", rooms: 20 });
    const saturday = held({ checkIn: "2027-02-13", rooms: 30, category: { sleeps: 2 } });
    expect(fullestNight([friday, saturday])).toEqual({ rooms: 30, people: 60 });
    expect(fullestNight([held(), saturday])).toEqual({ rooms: 70, people: 180 });
    expect(fullestNight([])).toEqual({ rooms: 0, people: 0 });
  });

  it("doesn't guess how many people fit while a kind of room does not say", () => {
    const suites = held({ rooms: 2, category: { sleeps: null } });
    expect(fullestNight([held(), suites])).toEqual({ rooms: 42, people: null });
    expect(fullestNight([held(), { ...suites, roomsGivenBack: 2 }]).people).toBe(120);
  });
});
