import type { VendorListItem } from "@ampm/core";

import { FRAMES_ID, framesUnrated, PHOTOGRAPHY_ID } from "../vendors/vendors.test-utils";
import { SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import { weddingFixture } from "../weddings/weddings.test-utils";
import { daysNeeded, isOnOffer, offeredAlready, pickDetail } from "./vendor-picks";
import { CHOSEN, EVERY, SHUTTER_ID, WAITING } from "./wedding-vendors.test-utils";

const saidOf = (status: "available" | "booked" | null, isStale = false): VendorListItem => ({
  ...framesUnrated,
  availability: status ? { status, isStale, verifiedAt: "2026-11-02T06:30:00.000Z" } : null,
});

describe("who can be added", () => {
  it("is anyone AMPM still works with", () => {
    const statuses = ["prospective", "active", "preferred", "inactive", "blacklisted"] as const;
    expect(statuses.filter((status) => isOnOffer({ status }))).toEqual([
      "prospective",
      "active",
      "preferred",
    ]);
  });

  it("is nobody the wedding has for the same work already, unless it was turned down", () => {
    const whole = { categoryId: PHOTOGRAPHY_ID, functionId: null };
    expect([...offeredAlready(EVERY, whole)]).toEqual([FRAMES_ID]);
    // Chosen for the whole wedding, and still free to be offered for the Sangeet alone.
    const sangeet = { ...whole, functionId: SANGEET.id };
    expect([...offeredAlready(EVERY, sangeet)]).toEqual([SHUTTER_ID]);
    expect(offeredAlready([{ ...CHOSEN, status: "declined" }, WAITING], whole).size).toBe(0);
  });
});

it("looks for the function's day, or the wedding's days", () => {
  const wedding = weddingFixture();
  expect(daysNeeded(wedding, "2027-02-13")).toEqual({ from: "2027-02-13", to: "2027-02-13" });
  expect(daysNeeded(wedding, undefined)).toEqual({ from: "2027-02-12", to: "2027-02-14" });
});

describe("what stands under each", () => {
  it.each([
    [saidOf("available"), "First choice. Udaipur. Free on those days"],
    [saidOf("booked"), "First choice. Udaipur. Booked on those days"],
    [saidOf("available", true), "First choice. Udaipur. Free on those days, but ask again"],
    [saidOf(null), "First choice. Udaipur. Not asked about those days"],
    // A reader who may not know when it is free is told nothing of it.
    [framesUnrated, "First choice. Udaipur"],
  ])("%#", (vendor, said) => {
    expect(pickDetail(vendor, false)).toBe(said);
  });

  it("says one is offered already before anything else", () => {
    expect(pickDetail(saidOf("booked"), true)).toBe("Offered for this already");
  });
});
