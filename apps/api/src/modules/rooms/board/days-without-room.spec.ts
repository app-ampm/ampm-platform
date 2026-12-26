import { describe, expect, it } from "vitest";

import type { RoomOnBoard, RoomPersonStanding } from "@ampm/core";

import { daysWithoutRoom } from "./days-without-room.js";
import type { Journey } from "./rooming.repository.js";

const room = (
  id: string,
  [checkIn, checkOut]: readonly [string, string],
  people: Readonly<Record<string, RoomPersonStanding>>,
): RoomOnBoard => ({
  id,
  hotelId: "lake",
  category: { id: "suite", name: "Suite", sleeps: 3 },
  wing: null,
  floor: null,
  number: id,
  checkIn,
  checkOut,
  extraBeds: 0,
  isStepFree: false,
  isApart: false,
  keptFor: null,
  notes: null,
  status: "proposed",
  people: Object.entries(people).map(([guestId, standing]) => ({
    guestId,
    name: guestId,
    ageBand: "adult",
    household: { id: "h", name: "Kapoor family" },
    standing,
  })),
});
const comes = (guestId: string, day: string): Journey => ({ guestId, direction: "arrival", day });
const leaves = (guestId: string, day: string): Journey => ({
  guestId,
  direction: "departure",
  day,
});

const WEDDING_NIGHTS = ["2027-02-12", "2027-02-15"] as const;
const ONE = room("211", WEDDING_NIGHTS, { rohan: "coming", meera: "maybe" });

describe("the days somebody has no room (D-396)", () => {
  it("are those before the first of their nights, and after the last", () => {
    const journeys = [leaves("meera", "2027-02-16"), comes("rohan", "2027-02-11")];
    expect(daysWithoutRoom([ONE], journeys)).toEqual([
      { roomId: "211", guestId: "rohan", end: "comes_before", day: "2027-02-11" },
      { roomId: "211", guestId: "meera", end: "leaves_after", day: "2027-02-16" },
    ]);
  });

  it("are none when they come and go on the days the room is theirs", () => {
    const journeys = [comes("rohan", "2027-02-12"), leaves("rohan", "2027-02-15")];
    expect(daysWithoutRoom([ONE], journeys)).toEqual([]);
  });

  it("count every room of theirs together", () => {
    const before = room("14", ["2027-02-11", "2027-02-12"], { rohan: "coming" });
    const journeys = [
      comes("rohan", "2027-02-11"),
      comes("meera", "2027-02-10"),
      leaves("rohan", "2027-02-16"),
    ];
    expect(daysWithoutRoom([ONE, before], journeys)).toEqual([
      { roomId: "211", guestId: "meera", end: "comes_before", day: "2027-02-10" },
      { roomId: "211", guestId: "rohan", end: "leaves_after", day: "2027-02-16" },
    ]);
    expect(daysWithoutRoom([ONE, before], [comes("rohan", "2027-02-10")])[0]?.roomId).toBe("14");
  });

  it("are not said of whoever has no room, or does not come any more", () => {
    const left = room("15", WEDDING_NIGHTS, { nikhil: "not_coming", asha: "gone" });
    const journeys = ["nikhil", "asha", "lata"].map((guestId) => comes(guestId, "2027-02-10"));
    expect(daysWithoutRoom([left], journeys)).toEqual([]);
  });
});
