import { describe, expect, it } from "vitest";

import {
  isVendorWordStale,
  vendorDayWarnings,
  vendorOverDays,
  type VendorDays,
} from "./vendor-days";

const EARLY = "2026-12-01T06:00:00.000Z";
const LATE = "2026-12-20T06:00:00.000Z";

const run = (
  dateFrom: string,
  dateTo: string,
  status: VendorDays["status"],
  verifiedAt = LATE,
): VendorDays => ({ dateFrom, dateTo, status, verifiedAt });

const over = (...days: VendorDays[]) => vendorOverDays(days, "2027-11-20", "2027-11-22");

describe("vendorOverDays", () => {
  it("has nothing to say of days nobody asked about", () => {
    expect(over()).toBeNull();
    expect(over(run("2027-11-01", "2027-11-19", "available"))).toBeNull();
    expect(over(run("2027-11-23", "2027-11-30", "booked"))).toBeNull();
  });

  it("says a vendor is free only when it said so of every day", () => {
    expect(over(run("2027-11-01", "2027-11-30", "available"))?.status).toBe("available");
    expect(over(run("2027-11-20", "2027-11-22", "available"))?.status).toBe("available");
    expect(over(run("2027-11-20", "2027-11-21", "available"))).toBeNull();
    expect(over(run("2027-11-21", "2027-11-30", "available"))).toBeNull();
  });

  it("adds up runs that touch, in whatever order they were written down", () => {
    const touching = [
      run("2027-11-22", "2027-11-25", "available"),
      run("2027-11-18", "2027-11-21", "available"),
    ];
    expect(over(...touching)?.status).toBe("available");
    const apart = [
      run("2027-11-18", "2027-11-20", "available"),
      run("2027-11-22", "2027-11-25", "available"),
    ];
    expect(over(...apart)).toBeNull();
  });

  it("lets a run inside a longer one add nothing and take nothing", () => {
    const nested = [
      run("2027-11-01", "2027-11-30", "available"),
      run("2027-11-20", "2027-11-20", "available"),
    ];
    expect(over(...nested)?.status).toBe("available");
  });

  it.each([
    ["one booked day over free ones", "booked"],
    ["one day off over free ones", "unavailable"],
    ["one held day over free ones", "tentative"],
  ] as const)("puts %s first", (_, status) => {
    const free = run("2027-11-01", "2027-11-30", "available");
    expect(over(free, run("2027-11-22", "2027-11-22", status))?.status).toBe(status);
  });

  it("puts a booked day before a held one", () => {
    const held = run("2027-11-20", "2027-11-20", "tentative");
    expect(over(held, run("2027-11-21", "2027-11-21", "booked"))?.status).toBe("booked");
  });

  it("gives the oldest word its answer rests on, and no other", () => {
    const answer = over(
      run("2027-11-18", "2027-11-21", "available", LATE),
      run("2027-11-22", "2027-11-25", "available", EARLY),
    );
    expect(answer).toEqual({ status: "available", verifiedAt: EARLY });
    const booked = over(
      run("2027-11-01", "2027-11-30", "available", EARLY),
      run("2027-11-21", "2027-11-21", "booked", LATE),
    );
    expect(booked).toEqual({ status: "booked", verifiedAt: LATE });
  });
});

describe("isVendorWordStale", () => {
  const now = new Date("2026-12-23T06:00:00.000Z");

  it("counts on it until its days are up", () => {
    expect(isVendorWordStale("2026-11-23T06:00:00.000Z", 30, now)).toBe(false);
    expect(isVendorWordStale("2026-11-23T05:59:59.000Z", 30, now)).toBe(true);
  });
});

describe("vendorDayWarnings", () => {
  const said = (status: VendorDays["status"], isStale = false) => ({
    status,
    verifiedAt: LATE,
    isStale,
  });

  it("has nothing to say of a vendor who said it is free a few days ago", () => {
    expect(vendorDayWarnings(said("available"), false)).toEqual([]);
  });

  it.each([
    ["booked", "booked"],
    ["unavailable", "away"],
    ["tentative", "held"],
  ] as const)("names a vendor that is %s", (status, warning) => {
    expect(vendorDayWarnings(said(status), false)).toEqual([warning]);
  });

  it("asks for a word where there is none, or an old one", () => {
    expect(vendorDayWarnings(null, false)).toEqual(["not_asked"]);
    expect(vendorDayWarnings(said("available", true), false)).toEqual(["ask_again"]);
    expect(vendorDayWarnings(said("booked", true), false)).toEqual(["booked", "ask_again"]);
  });

  it("says another of AMPM's weddings has them, whatever they said", () => {
    expect(vendorDayWarnings(said("available"), true)).toEqual(["another_wedding"]);
    expect(vendorDayWarnings(null, true)).toEqual(["another_wedding", "not_asked"]);
  });
});
