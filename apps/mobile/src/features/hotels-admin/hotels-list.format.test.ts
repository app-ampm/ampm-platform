import { destinationListItemFixture } from "./hotels-admin.test-utils";
import {
  checkedAgo,
  formsToRead,
  hotelsSubtitle,
  hotelsTitle,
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

  it("says how old the rates are, and how long ago a hotel was checked", () => {
    expect(oldRatesTitle(1, 120)).toBe("1 hotel has rates older than 120 days");
    expect(oldRatesTitle(27, 120)).toBe("27 hotels have rates older than 120 days");
    const now = new Date("2026-11-05T10:00:00.000Z");
    expect(checkedAgo("2026-11-05T06:00:00.000Z", now)).toBe("Today");
    expect(checkedAgo("2026-11-04T06:00:00.000Z", now)).toBe("Yesterday");
    expect(checkedAgo("2026-06-14T06:00:00.000Z", now)).toBe("144 days ago");
  });

  it("names a hotel's rooms only when it has given them", () => {
    expect(roomsLabel({ totalRooms: null })).toBeNull();
    expect(roomsLabel({ totalRooms: 1 })).toBe("1 room");
    expect(roomsLabel({ totalRooms: 80 })).toBe("80 rooms");
  });
});
