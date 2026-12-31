import type { WeddingDetailsView } from "@ampm/core";

import { hotelFixture, summaryFixture } from "./hotels.test-utils";
import {
  cardSpoken,
  foundLine,
  guestOptions,
  holdsChip,
  hotelCardLine,
  rateChip,
  showHotelsLabel,
  weddingDates,
} from "./search.format";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const ON_REQUEST = summaryFixture({
  ratesFreshness: "on_request",
  ratesAsOf: null,
  priceRange: null,
});
const STALE = summaryFixture({
  ratesFreshness: "stale",
  ratesAsOf: "2026-06-14T06:30:00.000Z",
});

const wedding = (from: string | null, to: string | null): WeddingDetailsView => ({
  brideName: "Ananya",
  groomName: "Rohan",
  preferredLocations: null,
  tentativeDateFrom: from,
  tentativeDateTo: to,
  contactPreference: null,
  confirmedAt: null,
});

describe("the number of guests to search for", () => {
  it("offers round steps after 'Any number'", () => {
    expect(guestOptions(null).map(({ label }) => label)).toEqual([
      "Any number",
      "About 100",
      "About 200",
      "About 300",
      "About 500",
      "About 800",
    ]);
  });

  it("puts the number the client told AMPM in its place among them, once", () => {
    expect(guestOptions(160).map(({ value }) => value)).toEqual([
      "any",
      "100",
      "160",
      "200",
      "300",
      "500",
      "800",
    ]);
    expect(guestOptions(300)).toHaveLength(6);
    expect(guestOptions(1200).at(-1)).toEqual({ value: "1200", label: "About 1,200" });
  });
});

describe("weddingDates", () => {
  it("reads the dates as the client gave them, one day or several", () => {
    expect(weddingDates(wedding("2027-02-12", "2027-02-14"))).toBe("12 to 14 February 2027");
    expect(weddingDates(wedding("2027-02-12", null))).toBe("12 February 2027");
  });

  it("is nothing while they have not decided, or the wedding has not loaded", () => {
    expect(weddingDates(wedding(null, null))).toBeNull();
    expect(weddingDates(undefined)).toBeNull();
  });
});

describe("what a search found", () => {
  it("counts the hotels on the button once they are known", () => {
    expect(showHotelsLabel(null)).toBe("Show hotels");
    expect(showHotelsLabel({ count: 0, hasMore: false })).toBe("Show hotels");
    expect(showHotelsLabel({ count: 1, hasMore: false })).toBe("Show 1 hotel");
    expect(showHotelsLabel({ count: 50, hasMore: true })).toBe("Show 50+ hotels");
  });

  it("says when, for how many and how many hotels, only what is known", () => {
    expect(foundLine({ dates: "12 to 14 February 2027", guests: 300, count: "14 hotels" })).toBe(
      "12 to 14 February 2027, 300 guests, 14 hotels",
    );
    expect(foundLine({ dates: null, guests: 1200, count: null })).toBe("1,200 guests");
    expect(foundLine({ dates: null, guests: undefined, count: null })).toBe("");
  });
});

describe("a hotel card's facts", () => {
  it("lines up the place, the stars and the rooms, or says fully where it is", () => {
    expect(hotelCardLine(hotelFixture())).toBe("Udaipur, 5-star, 84 rooms");
    expect(hotelCardLine(hotelFixture({ starCategory: "5 star deluxe" }))).toBe(
      "Udaipur, 5-star deluxe, 84 rooms",
    );
    expect(hotelCardLine(hotelFixture({ starCategory: "Heritage" }))).toBe(
      "Udaipur, Heritage, 84 rooms",
    );
    expect(hotelCardLine(hotelFixture({ starCategory: null }))).toBe("Udaipur, 84 rooms");
    expect(hotelCardLine(hotelFixture({ starCategory: null, totalRooms: null }))).toBe(
      "Udaipur, Rajasthan",
    );
  });

  it("says in words, not only in colour, whether the guests fit", () => {
    expect(holdsChip(summaryFixture(), null)).toEqual({
      label: "Holds 900",
      tone: "success",
      icon: null,
    });
    expect(holdsChip(summaryFixture(), 900)).toEqual({ label: "Holds 900", tone: "success" });
    expect(holdsChip(summaryFixture(), 1000)).toEqual({
      label: "Holds 900, too small for 1,000",
      tone: "danger",
    });
    expect(holdsChip(summaryFixture({ capacity: null }), 300)).toBeNull();
  });

  it("dates the rate, and calls an old one old", () => {
    expect(rateChip(summaryFixture(), NOW)).toMatchObject({ label: "Checked 2 Nov" });
    expect(rateChip(STALE, NOW)).toEqual({ label: "Old rate, 14 Jun", tone: "neutral" });
    expect(rateChip(summaryFixture({ ratesAsOf: null }), NOW)?.label).toBe("Checked");
    expect(rateChip({ ...STALE, ratesAsOf: null }, NOW)?.label).toBe("Old rate");
    expect(rateChip(ON_REQUEST, NOW)).toBeNull();
  });

  it("speaks the same facts, with no amount for rates on request (AC-04)", () => {
    expect(cardSpoken(summaryFixture(), null, NOW)).toBe(
      "₹18,000 to ₹24,000 a night. Checked 2 Nov. Holds 900",
    );
    expect(cardSpoken(ON_REQUEST, 1000, NOW)).toBe(
      "Rates on request. Holds 900, too small for 1,000",
    );
  });
});
