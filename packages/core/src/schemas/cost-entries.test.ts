import { describe, expect, it } from "vitest";

import { costEntryCreateRequest, costEntryUpdateRequest } from "./cost-entries";

const entry = {
  description: "First payment to the florist",
  amount: { minor: 250_000, currency: "INR" },
  incurredAt: "2027-01-10",
};

describe("a cost on a line of the budget", () => {
  it("says what it was for, how much and when", () => {
    expect(costEntryCreateRequest.parse(entry)).toEqual(entry);
    for (const missing of ["description", "amount", "incurredAt"]) {
      expect(costEntryCreateRequest.safeParse({ ...entry, [missing]: undefined }).success).toBe(
        false,
      );
    }
  });

  it("is above zero: money that came back is not a cost", () => {
    for (const minor of [0, -100]) {
      const amount = { minor, currency: "INR" };
      expect(costEntryCreateRequest.safeParse({ ...entry, amount }).success).toBe(false);
    }
  });

  it("is put right by the fields sent alone", () => {
    expect(costEntryUpdateRequest.parse({ incurredAt: "2027-01-11" })).toEqual({
      incurredAt: "2027-01-11",
    });
    expect(costEntryUpdateRequest.safeParse({}).success).toBe(false);
  });
});
