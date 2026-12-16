import { describe, expect, it } from "vitest";

import {
  hotelIntakeContributorCorrection,
  hotelIntakeContributorMask,
  hotelIntakeContributorQuery,
} from "./hotel-intake-contributors";

describe("the contributor tool's contracts (Slice 14c)", () => {
  it("searches with two characters or more, paged", () => {
    expect(hotelIntakeContributorQuery.parse({ q: " as " })).toEqual({ q: "as", limit: 50 });
    expect(hotelIntakeContributorQuery.safeParse({ q: "a" }).success).toBe(false);
  });

  it("corrects at least one field, each read as the form reads it", () => {
    expect(hotelIntakeContributorCorrection.parse({ phone: "98765 43210" })).toEqual({
      phone: "+919876543210",
    });
    expect(hotelIntakeContributorCorrection.safeParse({}).success).toBe(false);
    expect(hotelIntakeContributorCorrection.safeParse({ email: "a@b.example" }).success).toBe(
      false,
    );
  });

  it("masks only with a reason", () => {
    expect(hotelIntakeContributorMask.safeParse({ reason: "" }).success).toBe(false);
    expect(hotelIntakeContributorMask.parse({ reason: " Asked by email " })).toEqual({
      reason: "Asked by email",
    });
  });
});
