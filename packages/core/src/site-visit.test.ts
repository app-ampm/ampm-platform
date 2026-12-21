import { describe, expect, it } from "vitest";

import { canReviewVisit, type VisitStanding } from "./site-visit";

describe("canReviewVisit (D-274)", () => {
  // 00:30 on 10 February in India, still the 9th in UTC.
  const now = new Date("2027-02-09T19:00:00.000Z");
  const on = (day: string, status: VisitStanding["status"]) =>
    canReviewVisit({ status, scheduledAt: `${day}T00:00:00.000Z` }, now);

  it("waits for the day, counted by India's calendar", () => {
    expect(on("2027-02-11", "confirmed")).toBe(false);
    expect(on("2027-02-10", "confirmed")).toBe(true);
    expect(on("2027-02-01", "proposed")).toBe(true);
  });

  it("takes a visit AMPM says is over, and never one called off", () => {
    expect(on("2027-02-11", "completed")).toBe(true);
    expect(on("2027-02-01", "cancelled")).toBe(false);
  });
});
