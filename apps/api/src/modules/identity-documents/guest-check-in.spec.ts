import { describe, expect, it } from "vitest";

import { checkingIn, keptUntil, type GuestNights } from "./guest-check-in.js";

const nights = (
  guestId: string,
  checkIn: string,
  checkOut: string,
  cameOn: string | null = null,
): GuestNights => ({ guestId, checkIn, checkOut, cameOn });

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
    expect(checkingIn([asha], today).has("asha")).toBe(isIn);
  });

  it("ends with the day they were checked in, and never later than without it (D-423)", () => {
    const came = (day: string) => [nights("asha", "2027-03-01", "2027-03-04", day)];
    expect(checkingIn(came("2027-03-01"), "2027-03-01").size).toBe(1);
    expect(checkingIn(came("2027-03-01"), "2027-03-02").size).toBe(0);
    expect(checkingIn(came("2027-03-02"), "2027-03-02").size).toBe(1);
    expect(checkingIn(came("2027-03-03"), "2027-03-03").size).toBe(0);
  });

  it("is said of each guest, and of each room they move to", () => {
    const moves = nights("asha", "2027-03-04", "2027-03-06");
    expect([
      ...checkingIn([asha, moves, nights("ravi", "2027-03-05", "2027-03-06")], "2027-03-04"),
    ]).toEqual(["asha", "ravi"]);
    expect(checkingIn([], "2027-03-01").size).toBe(0);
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
