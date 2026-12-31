import type { VerificationQueueItem } from "@ampm/core";

import { destinationListItemFixture } from "./hotels-admin.test-utils";
import {
  formsToRead,
  hotelChecked,
  hotelsNote,
  hotelsSubtitle,
  hotelsTitle,
  oldRatesOf,
  oldRatesTitle,
  roomsLabel,
} from "./hotels-list.format";

const places = [
  destinationListItemFixture({ hotelCount: 3 }),
  destinationListItemFixture({ name: "Goa", hotelCount: 1 }),
  destinationListItemFixture({ name: "Jaisalmer", hotelCount: 0 }),
];

describe("the hotels page's lines (Admin-Hotels)", () => {
  it("counts the hotels of every place, once the places have loaded", () => {
    expect(hotelsTitle(undefined)).toBe("Hotels");
    expect(hotelsTitle(places)).toBe("4 hotels");
    expect(hotelsTitle([places[1]!])).toBe("1 hotel");
  });

  it("counts only the places with a hotel, and the forms that wait", () => {
    expect(hotelsSubtitle(undefined, undefined)).toBeUndefined();
    expect(hotelsSubtitle(places, undefined)).toBe("In 2 destinations");
    expect(hotelsSubtitle(places, { count: 3, isCapped: false })).toBe(
      "In 2 destinations. 3 hotel forms to read.",
    );
  });

  it("says how many forms wait, with a + past a page, and nothing when none does", () => {
    expect(formsToRead(undefined)).toBeNull();
    expect(formsToRead({ count: 0, isCapped: false })).toBeNull();
    expect(formsToRead({ count: 1, isCapped: false })).toBe("1 hotel form to read");
    expect(formsToRead({ count: 200, isCapped: true })).toBe("200+ hotel forms to read");
  });

  it("says how old the rates are", () => {
    expect(oldRatesTitle(1, 120)).toBe("1 hotel has rates older than 120 days");
    expect(oldRatesTitle(27, 120)).toBe("27 hotels have rates older than 120 days");
  });

  it("names a hotel's rooms only when it has given them", () => {
    expect(roomsLabel({ totalRooms: null })).toBeNull();
    expect(roomsLabel({ totalRooms: 1 })).toBe("1 room");
    expect(roomsLabel({ totalRooms: 80 })).toBe("80 rooms");
  });
});

describe("the line under the title (AHotelsTeam)", () => {
  it("counts the hotels, those with old rates and the forms that wait", () => {
    const counts = { staleRates: 27, maxAgeDays: 90 };
    expect(hotelsNote(places, counts, { count: 3, isCapped: false })).toBe(
      "4 hotels. 27 need fresh rates. 3 hotel forms to read.",
    );
    expect(hotelsNote(places, { ...counts, staleRates: 1 }, undefined)).toBe(
      "4 hotels. 1 needs fresh rates.",
    );
    expect(hotelsNote(undefined, undefined, undefined)).toBeUndefined();
  });
});

describe("when a hotel was last checked", () => {
  const now = new Date("2026-12-31T10:00:00.000Z");
  const hotel = { lastVerifiedAt: "2026-12-02T09:00:00.000Z" };
  const old = (hotelId: string, more: Partial<VerificationQueueItem> = {}) =>
    ({
      hotelId,
      fieldGroup: "rates",
      status: "stale",
      verifiedAt: "2026-06-14T09:00:00.000Z",
      ...more,
    }) as VerificationQueueItem;
  const rates = (isWhole: boolean, isAllOld = false) =>
    oldRatesOf({
      items: [old("a"), old("b", { verifiedAt: null }), old("c", { status: "verified" })],
      isWhole,
      isAllOld,
    });

  it("says in gold since when its rates are old, whatever else was checked since", () => {
    expect(hotelChecked(hotel, rates(true)("a"), now)).toEqual({
      label: "Old rates, 14 June",
      tone: "danger",
    });
    expect(hotelChecked(hotel, rates(true)("b"), now).label).toBe("Old rates, never checked");
  });

  it("ticks a hotel only once every old one is known", () => {
    const good = { label: "2 December", tone: "success" };
    expect(hotelChecked(hotel, rates(true)("c"), now)).toEqual(good);
    expect(hotelChecked(hotel, rates(false)("c"), now)).toEqual({ ...good, tone: "neutral" });
  });

  it("says a hotel is old where the list shows only those, though the queue has not named it", () => {
    expect(hotelChecked(hotel, rates(false, true)("d"), now).label).toBe("Old rates");
  });

  it("says a hotel was never checked", () => {
    expect(hotelChecked({ lastVerifiedAt: null }, { kind: "good" }, now)).toEqual({
      label: "Not yet",
      tone: "danger",
    });
  });
});
