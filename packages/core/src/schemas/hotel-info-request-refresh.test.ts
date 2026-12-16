import { describe, expect, it } from "vitest";

import {
  HOTEL_INFO_REQUEST_BULK_MAX,
  hotelInfoRequestBulkItem,
  hotelInfoRequestBulkRefreshRequest,
} from "./hotel-info-request-refresh.js";

/* Bulk refresh requests and reminders (Slice 14, D-201): the strict contracts. */

const HOTEL = "0192f1a0-0000-7000-8000-0000000a0001";
const OTHER = "0192f1a0-0000-7000-8000-0000000a0002";

describe("hotelInfoRequestBulkRefreshRequest", () => {
  it("takes up to 25 distinct hotels, and emails nothing unless asked", () => {
    expect(hotelInfoRequestBulkRefreshRequest.parse({ hotelIds: [HOTEL, OTHER] })).toEqual({
      hotelIds: [HOTEL, OTHER],
      emailIt: false,
    });
  });

  it("refuses no hotel, a hotel twice, too many hotels, and any other field", () => {
    const parse = (body: object) => hotelInfoRequestBulkRefreshRequest.safeParse(body).success;
    expect(parse({ hotelIds: [] })).toBe(false);
    expect(parse({ hotelIds: [HOTEL, HOTEL] })).toBe(false);
    const many = Array.from(
      { length: HOTEL_INFO_REQUEST_BULK_MAX + 1 },
      (_, n) => `0192f1a0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    );
    expect(parse({ hotelIds: many })).toBe(false);
    expect(parse({ hotelIds: [HOTEL], kind: "onboarding" })).toBe(false);
  });
});

describe("hotelInfoRequestBulkItem", () => {
  it("reads a skipped hotel strictly: no link on a line that made no request", () => {
    const skipped = {
      hotelId: HOTEL,
      hotelName: null,
      outcome: "skipped",
      reason: "unknown_hotel",
      reference: null,
    };
    expect(hotelInfoRequestBulkItem.parse(skipped)).toEqual(skipped);
    const withLink = { ...skipped, link: { url: "https://x.example", expiresAt: "" } };
    expect(hotelInfoRequestBulkItem.safeParse(withLink).success).toBe(false);
  });
});
