import { describe, expect, it } from "vitest";

import { hotelVerificationPolicy } from "./config";
import { verificationBulkCreateRequest, verificationQueueQuery } from "./hotel-verification-queue";
import { hotelStaffListQuery } from "./hotels-admin";

const HOTEL = "0193a8b0-0000-7000-8000-000000000001";

describe("hotel verification queue contracts (D-235)", () => {
  it("reads the queue's filters and refuses an unknown group or a loose all flag", () => {
    expect(verificationQueueQuery.parse({ fieldGroup: "rates", all: "true" })).toMatchObject({
      fieldGroup: "rates",
      all: "true",
      limit: 50,
    });
    expect(verificationQueueQuery.safeParse({ fieldGroup: "pricing" }).success).toBe(false);
    expect(verificationQueueQuery.safeParse({ all: "false" }).success).toBe(false);
    expect(verificationQueueQuery.safeParse({ cursor: "next" }).success).toBe(false);
  });

  it("takes each field group once, at least one, with a staff source only", () => {
    const ok = { fieldGroups: ["rooms", "venues"], source: "phone" };
    expect(verificationBulkCreateRequest.safeParse(ok).success).toBe(true);
    expect(
      verificationBulkCreateRequest.safeParse({ ...ok, fieldGroups: ["rooms", "rooms"] }).success,
    ).toBe(false);
    expect(verificationBulkCreateRequest.safeParse({ ...ok, fieldGroups: [] }).success).toBe(false);
    expect(verificationBulkCreateRequest.safeParse({ ...ok, source: "hotel_form" }).success).toBe(
      false,
    );
    expect(verificationBulkCreateRequest.safeParse({ ...ok, hotelId: HOTEL }).success).toBe(false);
  });

  it("filters the catalogue by every freshness state, keeping stale rates", () => {
    for (const freshness of ["stale", "current", "any_stale", "never_verified"]) {
      expect(hotelStaffListQuery.safeParse({ freshness }).success).toBe(true);
    }
    expect(hotelStaffListQuery.safeParse({ freshness: "fresh" }).success).toBe(false);
  });

  it("keeps a stored policy without the due-soon window valid", () => {
    expect(hotelVerificationPolicy.safeParse({ maxAgeDays: 90 }).success).toBe(true);
    expect(hotelVerificationPolicy.safeParse({ maxAgeDays: 90, dueSoonDays: 0 }).success).toBe(
      false,
    );
  });
});
