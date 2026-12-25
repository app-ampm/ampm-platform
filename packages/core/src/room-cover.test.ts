import { describe, expect, it } from "vitest";

import { bedsIn, bedsNeeded, firstShortNight, nightsMeet } from "./room-cover";

const stay = (checkIn: string, checkOut: string) => ({
  checkIn: `2027-02-${checkIn}`,
  checkOut: `2027-02-${checkOut}`,
});
const held = (rooms: number, from: string, to: string, categoryId = "lake") => ({
  categoryId,
  rooms,
  ...stay(from, to),
});
const room = (from: string, to: string, categoryId = "lake", isApart = false) => ({
  categoryId,
  isApart,
  ...stay(from, to),
});

describe("firstShortNight", () => {
  it("has none while every room is one the hotel holds", () => {
    expect(firstShortNight([held(2, "12", "15")], [room("12", "15"), room("13", "14")])).toBeNull();
    expect(firstShortNight([], [])).toBeNull();
  });

  it("names the first night with too many, and how many are held", () => {
    expect(firstShortNight([held(1, "12", "15")], [room("12", "15"), room("13", "15")])).toEqual({
      night: "2027-02-13",
      categoryId: "lake",
      held: 1,
      onBoard: 2,
    });
  });

  it("lets a stay stand on two rows of rooms held", () => {
    const both = [held(1, "12", "13"), held(1, "13", "15")];
    expect(firstShortNight(both, [room("12", "15")])).toBeNull();
    expect(firstShortNight([both[0]!], [room("12", "15")])?.night).toBe("2027-02-13");
  });

  it("counts each kind of room on its own, and no room that was booked apart", () => {
    expect(firstShortNight([held(5, "12", "15")], [room("12", "13", "fort")])).toMatchObject({
      categoryId: "fort",
      held: 0,
    });
    expect(firstShortNight([], [room("12", "13", "fort", true)])).toBeNull();
  });
});

describe("nightsMeet", () => {
  it("lets one leave on the morning the other comes", () => {
    expect(nightsMeet(stay("12", "14"), stay("14", "15"))).toBe(false);
    expect(nightsMeet(stay("12", "14"), stay("13", "15"))).toBe(true);
  });
});

describe("beds", () => {
  it("gives a baby none and a child one", () => {
    expect(bedsNeeded([{ ageBand: "adult" }, { ageBand: "child" }, { ageBand: "infant" }])).toBe(2);
  });

  it("adds the extra ones, and does not guess", () => {
    expect(bedsIn({ sleeps: 2, extraBeds: 1 })).toBe(3);
    expect(bedsIn({ sleeps: null, extraBeds: 1 })).toBeNull();
  });
});
