import type { WeddingDetailsView } from "@ampm/core";

import { hotelFixture, summaryFixture } from "./hotels.test-utils";
import {
  cardSpoken,
  guestOptions,
  hotelFacts,
  moreLabel,
  rateChip,
  searchFor,
  showHotelsLabel,
  tooSmall,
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

  it("says after the place when and for how many, only what is known", () => {
    expect(searchFor("19 to 21 Nov", 260)).toBe("19 to 21 Nov, 260 guests");
    expect(searchFor(null, 1200)).toBe("1,200 guests");
    expect(searchFor(null, undefined)).toBe("");
  });

  it("counts the others under the hotel a phone opens on", () => {
    expect(moreLabel(13, false, "Udaipur")).toBe("13 more in Udaipur");
    expect(moreLabel(49, true, null)).toBe("49+ more hotels");
    expect(moreLabel(1, false, null)).toBe("1 more hotel");
    expect(moreLabel(0, true, null)).toBe("More hotels");
    expect(moreLabel(0, false, "Udaipur")).toBeNull();
  });
});

describe("a hotel card's facts", () => {
  it("gives the guests, the rooms and the stars, only as far as the hotel said", () => {
    expect(hotelFacts(hotelFixture())).toBe("900 guests, 84 rooms, 5-star");
    expect(hotelFacts(hotelFixture({ starCategory: "Heritage" }))).toBe(
      "900 guests, 84 rooms, Heritage",
    );
    const silent = { starCategory: null, totalRooms: null };
    expect(
      hotelFacts(hotelFixture({ ...silent, summary: summaryFixture({ capacity: null }) })),
    ).toBe("");
  });

  it("says in words when not everyone fits, and nothing when they do or nobody has said", () => {
    expect(tooSmall(summaryFixture(), 1000)).toBe("Too small for 1,000");
    expect(tooSmall(summaryFixture(), 900)).toBeNull();
    expect(tooSmall(summaryFixture(), null)).toBeNull();
    expect(tooSmall(summaryFixture({ capacity: null }), 300)).toBeNull();
  });

  it("dates the rate, and calls an old one old", () => {
    expect(rateChip(summaryFixture(), NOW)).toMatchObject({ label: "Checked 2 Nov" });
    expect(rateChip(STALE, NOW)).toEqual({ label: "Old rate, 14 Jun", tone: "neutral" });
    expect(rateChip(summaryFixture({ ratesAsOf: null }), NOW)?.label).toBe("Checked");
    expect(rateChip({ ...STALE, ratesAsOf: null }, NOW)?.label).toBe("Old rate");
    expect(rateChip(ON_REQUEST, NOW)).toBeNull();
  });

  it("speaks the same facts, with no amount for rates on request (AC-04)", () => {
    expect(cardSpoken(hotelFixture(), null, NOW)).toBe(
      "900 guests, 84 rooms, 5-star. ₹18,000 to ₹24,000 a night. Checked 2 Nov",
    );
    expect(cardSpoken(hotelFixture({ summary: ON_REQUEST }), 1000, NOW)).toBe(
      "900 guests, 84 rooms, 5-star. Too small for 1,000. Rates on request",
    );
  });
});
