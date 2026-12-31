import { BALLROOM, photoOf, REFERENCE, SUITE, videoOf } from "./hotel-page.fixtures";
import {
  hasHotelLocation,
  hotelLine,
  hotelPartLinks,
  pagePictures,
  pictureName,
  picturesLabel,
} from "./hotel-page.format";
import { detailFixture, NO_ACCESS } from "./hotels.test-utils";

/** A hotel that gave AMPM something for every part of the page. */
const FULL = detailFixture({ venues: [BALLROOM], rooms: [SUITE], references: [REFERENCE] });
/** A hotel that gave nothing but its rates, which are on request. */
const BARE = detailFixture({ description: null, address: null });

describe("hotelPartLinks", () => {
  it("links to every part the hotel has", () => {
    expect(hotelPartLinks(FULL, true).map(({ label }) => label)).toEqual([
      "Overview",
      "Venues",
      "Rooms",
      "Getting there",
      "Past weddings",
    ]);
  });

  it("offers none for a part that is not there, and names the last band for what it holds", () => {
    expect(hotelPartLinks(BARE, false).map(({ part }) => part)).toEqual(["overview"]);
    expect(hotelPartLinks({ ...BARE, facilities: ["Spa"] }, true)[1]).toEqual({
      part: "practical",
      label: "At the hotel",
    });
  });
});

describe("hasHotelLocation", () => {
  it("is anywhere to point the client: an address, a way there, a safe link", () => {
    expect(hasHotelLocation(detailFixture())).toBe(true);
    expect(hasHotelLocation(BARE)).toBe(false);
    expect(hasHotelLocation({ ...BARE, website: "https://pavilion.example" })).toBe(true);
    expect(hasHotelLocation({ ...BARE, streetViewRef: "https://maps.app.goo.gl/abc" })).toBe(true);
    const access = { ...NO_ACCESS, cityCentreDistanceKm: 3 };
    expect(hasHotelLocation({ ...BARE, access })).toBe(true);
  });

  it("is not a link that cannot be shown", () => {
    expect(hasHotelLocation({ ...BARE, website: "javascript:alert(1)" })).toBe(false);
    expect(hasHotelLocation({ ...BARE, streetViewRef: "   " })).toBe(false);
  });
});

describe("hotelLine", () => {
  it("says what it is, where, and what is on site", () => {
    expect(hotelLine(FULL)).toBe("5-star hotel in Udaipur, Rajasthan. 84 rooms and one venue.");
    expect(hotelLine({ ...FULL, venues: [BALLROOM, BALLROOM], totalRooms: null })).toBe(
      "5-star hotel in Udaipur, Rajasthan. Two venues.",
    );
    expect(hotelLine({ ...BARE, starCategory: null, totalRooms: null })).toBe(
      "Hotel in Udaipur, Rajasthan.",
    );
  });
});

describe("the pictures", () => {
  const photos = (count: number) => Array.from({ length: count }, (_, i) => photoOf(String(i)));
  const ids = (hotel: Parameters<typeof pagePictures>[0]) => {
    const { strip, closing } = pagePictures(hotel);
    return [strip.map(({ id }) => id.slice(-1)), closing?.id.slice(-1) ?? null];
  };

  it("counts the photos and the videos, and says nothing of none", () => {
    const hotel = { ...BARE, gallery: photos(2), videos: [videoOf("1")] };
    expect(picturesLabel(hotel)).toBe("2 photos, 1 video");
    expect(picturesLabel({ ...BARE, gallery: photos(1) })).toBe("1 photo");
    expect(picturesLabel(BARE)).toBeNull();
  });

  it("counts pictures only: a video in the gallery has none to show (AC-24.1)", () => {
    const film = { ...photoOf("2"), kind: "video" as const };
    expect(picturesLabel({ ...BARE, gallery: [film] })).toBeNull();
  });

  it("uses each of them once down the page: the first on top, the last at the foot", () => {
    expect(ids({ ...BARE, gallery: photos(6) })).toEqual([["1", "2", "3"], "5"]);
    expect(ids({ ...BARE, gallery: photos(4) })).toEqual([["1", "2"], "3"]);
    expect(ids({ ...BARE, gallery: photos(3) })).toEqual([[], "2"]);
    expect(ids({ ...BARE, gallery: photos(1) })).toEqual([[], null]);
    expect(ids(BARE)).toEqual([[], null]);
  });

  it("names a picture by its caption, else by the room or the venue it is of", () => {
    expect(pictureName(FULL, photoOf("1", "The lawn at dusk"))).toBe("The lawn at dusk");
    expect(pictureName(FULL, { ...photoOf("1"), subjectId: BALLROOM.id })).toBe(BALLROOM.name);
    expect(pictureName(FULL, { ...photoOf("1"), subjectId: SUITE.id })).toBe(SUITE.name);
    expect(pictureName(FULL, photoOf("1"))).toBeNull();
  });
});
