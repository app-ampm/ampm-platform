import { describe, expect, it } from "vitest";

import { hasItsDayBegun, isOnItsDay } from "./day-of-function";

const sangeet = { functionDate: "2027-02-13", startTime: "19:30" };
const at = (iso: string): Date => new Date(iso);

describe("the day of a function (D-419)", () => {
  it("lasts from midnight in India until six the next morning", () => {
    expect(isOnItsDay(sangeet, at("2027-02-12T18:29:59Z"))).toBe(false);
    expect(isOnItsDay(sangeet, at("2027-02-12T18:30:00Z"))).toBe(true);
    expect(isOnItsDay(sangeet, at("2027-02-14T00:29:59Z"))).toBe(true);
    expect(isOnItsDay(sangeet, at("2027-02-14T00:30:00Z"))).toBe(false);
  });

  it("has begun from then on, however long ago", () => {
    expect(hasItsDayBegun(sangeet, at("2027-02-12T18:29:59Z"))).toBe(false);
    expect(hasItsDayBegun(sangeet, at("2027-02-12T18:30:00Z"))).toBe(true);
    expect(hasItsDayBegun(sangeet, at("2027-03-01T00:00:00Z"))).toBe(true);
  });

  it("begins the evening before for one that starts in the night", () => {
    const pheras = { functionDate: "2027-02-14", startTime: "01:00" };
    expect(isOnItsDay(pheras, at("2027-02-13T13:29:59Z"))).toBe(false);
    expect(isOnItsDay(pheras, at("2027-02-13T13:30:00Z"))).toBe(true);
  });

  it("is its whole date while nobody has said a time", () => {
    const brunch = { functionDate: "2027-02-14", startTime: null };
    expect(isOnItsDay(brunch, at("2027-02-13T18:30:00Z"))).toBe(true);
  });
});
