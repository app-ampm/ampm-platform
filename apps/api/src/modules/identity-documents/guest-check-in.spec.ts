import { describe, expect, it } from "vitest";

import {
  asksWhy,
  checkingIn,
  keptUntil,
  lastChange,
  type GuestNights,
  type RoomChange,
} from "./guest-check-in.js";

const WEDDING = { from: "2027-03-03", to: "2027-03-05" };

const nights = (
  guestId: string,
  checkIn: string,
  checkOut: string,
  cameOn: string | null = null,
  changes: readonly RoomChange[] = [],
): GuestNights => ({ guestId, checkIn, checkOut, cameOn, changes });

describe("who is checking in (permission-matrix §5.10)", () => {
  const asha = nights("asha", "2027-03-01", "2027-03-04");

  it.each([
    ["2027-02-27", false],
    ["2027-02-28", true],
    ["2027-03-01", true],
    ["2027-03-02", true],
    ["2027-03-03", false],
    ["2027-03-04", false],
  ])("on %s is %s, for a room that opens on 1 March", (today, isIn) => {
    expect(checkingIn([asha], WEDDING, today).has("asha")).toBe(isIn);
  });

  it("ends with the day they were checked in, and never later than without it (D-423)", () => {
    const came = (day: string) => [nights("asha", "2027-03-01", "2027-03-04", day)];
    expect(checkingIn(came("2027-03-01"), WEDDING, "2027-03-01").size).toBe(1);
    expect(checkingIn(came("2027-03-01"), WEDDING, "2027-03-02").size).toBe(0);
    expect(checkingIn(came("2027-03-02"), WEDDING, "2027-03-02").size).toBe(1);
    expect(checkingIn(came("2027-03-03"), WEDDING, "2027-03-03").size).toBe(0);
  });

  it("is said of each guest, and of each room they move to", () => {
    const moves = nights("asha", "2027-03-04", "2027-03-06");
    const ravi = nights("ravi", "2027-03-05", "2027-03-06");
    const coming = checkingIn([asha, moves, ravi], WEDDING, "2027-03-04");
    expect([...coming.keys()]).toEqual(["asha", "ravi"]);
    expect(checkingIn([], WEDDING, "2027-03-01").size).toBe(0);
  });

  it.each([
    ["2027-02-23", false],
    ["2027-02-24", true],
    ["2027-03-06", true],
    ["2027-03-07", false],
  ])("on %s is %s, for a room moved to that day: only around the wedding itself", (today, isIn) => {
    const moved = nights("asha", today, "2027-03-20");
    expect(checkingIn([moved], WEDDING, today).has("asha")).toBe(isIn);
  });
});

describe("who says why they open one", () => {
  const now = new Date("2027-03-02T06:00:00.000Z");
  const hoursAgo = (by: string | null, hours: number): RoomChange => ({
    by,
    at: new Date(now.getTime() - hours * 3_600_000),
  });

  it("is a Super Admin always, and never one who was given the permission", () => {
    expect(asksWhy("break_glass", [], "me", now)).toBe(true);
    expect(asksWhy("granted", [hoursAgo("me", 1)], "me", now)).toBe(false);
  });

  it("is whoever arranged the guest's room themselves within a day", () => {
    expect(asksWhy("check_in", [hoursAgo("other", 1), hoursAgo("me", 23)], "me", now)).toBe(true);
    expect(asksWhy("check_in", [hoursAgo("other", 1), hoursAgo("me", 25)], "me", now)).toBe(false);
    expect(asksWhy("check_in", [], "me", now)).toBe(false);
  });

  it("keeps the last change of the room with the event", () => {
    const stay = nights("asha", "2027-03-02", "2027-03-04", null, [
      hoursAgo("other", 30),
      hoursAgo("me", 2),
    ]);
    const changes = checkingIn([stay], WEDDING, "2027-03-02").get("asha") ?? [];
    expect(lastChange(changes)).toEqual({
      changedBy: "me",
      changedAt: "2027-03-02T04:00:00.000Z",
    });
    expect(lastChange([])).toBeNull();
  });
});

describe("how long a document is kept (AC-10.9)", () => {
  it("is thirty days from the day the guest leaves their last room", () => {
    const rooms = [
      nights("a", "2027-03-04", "2027-03-06"),
      nights("a", "2027-03-01", "2027-03-04"),
    ];
    expect(keptUntil(rooms, "2027-03-05", 30)).toBe("2027-04-05");
  });

  it("is thirty days from the wedding's last day for a guest with no room", () => {
    expect(keptUntil([], "2027-02-14", 30)).toBe("2027-03-16");
  });
});
