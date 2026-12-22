import {
  BALLROOM,
  photoOf,
  ratesOf,
  REFERENCE,
  ROOM_RATE,
  SUITE,
  TAX,
  TERRACE,
  VEG_PLATE,
  videoOf,
} from "./hotel-page.fixtures";
import {
  hasHotelLocation,
  headlineUnit,
  hotelFit,
  hotelTabs,
  kitchenLines,
  openSection,
  picturesLabel,
  rateLine,
  sideRates,
  venueAreaCell,
  venueHold,
  venueMoreLines,
  venueNote,
} from "./hotel-page.format";
import { detailFixture, NO_ACCESS, NO_FOOD, summaryFixture } from "./hotels.test-utils";

/** A hotel that gave AMPM everything a tab can stand on. */
const FULL = detailFixture({
  venues: [BALLROOM],
  rooms: [SUITE],
  food: { ...NO_FOOD, cuisines: ["Indian"] },
  gallery: [photoOf("1")],
  videos: [videoOf("1")],
  references: [REFERENCE],
});
/** A hotel that gave nothing but its rates, which are on request. */
const BARE = detailFixture({ description: null, address: null });

const values = (...args: Parameters<typeof hotelTabs>) => hotelTabs(...args).map((t) => t.value);

describe("hotelTabs", () => {
  it("opens a phone on the costs, and a desk on the venues, whose card has the costs beside it", () => {
    expect(values(FULL, "phone")).toEqual([
      "costs",
      "venues",
      "rooms",
      "menus",
      "map",
      "about",
      "photos",
      "videos",
      "weddings",
    ]);
    expect(values(FULL, "desk").slice(0, 3)).toEqual(["venues", "rooms", "costs"]);
    expect(hotelTabs(FULL, "phone")[0]?.label).toBe("Costs");
    expect(hotelTabs(FULL, "desk")).toContainEqual({ value: "costs", label: "Rates" });
  });

  it("offers a tab only for what the API sent; on request is an answer too", () => {
    expect(values(BARE, "phone")).toEqual(["costs"]);
    expect(values(detailFixture({ description: null }), "phone")).toEqual(["costs", "map"]);
  });

  it("offers About for a hotel whose only words are its facilities", () => {
    expect(values({ ...BARE, facilities: ["Spa"] }, "desk")).toEqual(["costs", "about"]);
  });

  it("offers Photos for pictures only: a video in the gallery has none to show (AC-24.1)", () => {
    const film = { ...photoOf("2"), kind: "video" as const };
    expect(values({ ...BARE, gallery: [film] }, "phone")).toEqual(["costs"]);
  });

  it("keeps the pick where the layout has that tab, else opens its first", () => {
    const tabs = hotelTabs(FULL, "desk");
    expect(openSection(tabs, "rooms")).toBe("rooms");
    expect(openSection(tabs, undefined)).toBe("venues");
    expect(openSection(hotelTabs(BARE, "phone"), "rooms")).toBe("costs");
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

describe("picturesLabel", () => {
  it("counts the photos and the videos, in a phone's words and a desk's", () => {
    const hotel = { ...BARE, gallery: [photoOf("1"), photoOf("2")], videos: [videoOf("1")] };
    expect(picturesLabel(hotel, "phone")).toBe("2 photos, 1 video");
    expect(picturesLabel(hotel, "desk")).toBe("All 2 photos and 1 video");
  });

  it("does not say 'all' of one, and says nothing of none", () => {
    expect(picturesLabel({ ...BARE, gallery: [photoOf("1")] }, "desk")).toBe("1 photo");
    expect(picturesLabel(BARE, "desk")).toBeNull();
  });
});

describe("hotelFit", () => {
  const hotel = detailFixture({ venues: [BALLROOM, TERRACE] });

  it("answers whether everyone fits, with the hotel's size", () => {
    expect(hotelFit(hotel, 160)).toEqual({
      text: "Holds 900, so your 160 fit. 84 rooms and two venues on site.",
      fits: true,
    });
    expect(hotelFit(hotel, 1200)).toEqual({
      text: "Holds 900, too few for your 1,200. 84 rooms and two venues on site.",
      fits: false,
    });
  });

  it("only says what the hotel holds while nobody has said how many are coming", () => {
    const large = { ...BARE, summary: summaryFixture({ capacity: { min: 200, max: 1100 } }) };
    expect(hotelFit({ ...large, totalRooms: null }, null)).toEqual({
      text: "Holds 1,100 guests.",
      fits: null,
    });
  });

  it("starts the second sentence with a capital when it opens with the venues", () => {
    const small = { ...hotel, venues: [BALLROOM], totalRooms: null };
    expect(hotelFit(small, null)?.text).toBe("Holds 900 guests. One venue on site.");
    expect(hotelFit(small, 160)?.text).toBe("Holds 900, so your 160 fit. One venue on site.");
  });

  it("says what is on site when the hotel has not said how many it holds, else nothing", () => {
    const summary = summaryFixture({ capacity: null });
    expect(hotelFit({ ...hotel, venues: [BALLROOM], totalRooms: null, summary }, 160)).toEqual({
      text: "One venue on site.",
      fits: null,
    });
    expect(hotelFit({ ...BARE, totalRooms: null, summary }, 160)).toBeNull();
  });
});

describe("a venue against the guests", () => {
  const venues = [BALLROOM, TERRACE];

  it("measures its largest layout against the hotel's largest venue", () => {
    expect(venueHold(BALLROOM, venues, 160)).toEqual({ count: 900, share: 1, fits: true });
    expect(venueHold(TERRACE, venues, 300)).toEqual({ count: 180, share: 0.2, fits: false });
    expect(venueHold(TERRACE, venues, null).fits).toBeNull();
    expect(venueHold({ ...TERRACE, capacityReception: null }, venues, 300)).toEqual({
      count: null,
      share: 0,
      fits: null,
    });
  });

  it("counts guests as the hotel's own line does, seated or standing, never in theatre rows", () => {
    // A terrace of 90 standing and 140 in rows: the page says it holds 90, so 140 guests do not fit.
    const rows = { ...TERRACE, capacityReception: 90, capacityTheatre: 140 };
    expect(venueHold(rows, [rows], 140)).toEqual({ count: 90, share: 1, fits: false });
  });

  it("shows a venue's rows when they are all the hotel gave, without saying whether guests fit", () => {
    const rowsOnly = { ...TERRACE, capacityReception: null, capacityTheatre: 60 };
    expect(venueHold(rowsOnly, [BALLROOM, rowsOnly], 50)).toMatchObject({ count: 60, fits: null });
  });

  it("keeps a venue's square metres on one line in the table's narrow column", () => {
    const published = { ...BALLROOM, areaSqm: 250, areaSqft: 2691 };
    expect(venueAreaCell(published)).toBe("2,691 sq ft (250\u00A0m²)");
    expect(venueAreaCell({ ...BALLROOM, areaSqm: null, areaSqft: null })).toBe("Not given");
  });

  it("says so in words under its bar", () => {
    expect(venueNote(BALLROOM, true, 160)).toBe("Ballroom, indoor, takes all 160");
    expect(venueNote(TERRACE, false, 300)).toBe("Terrace, outdoor, for a smaller function");
    expect(venueNote(TERRACE, null, null)).toBe("Terrace, outdoor");
  });

  it("adds everything else the hotel said, with its floor area only where no column has it", () => {
    expect(venueMoreLines(BALLROOM, { withArea: true })).toEqual([
      "A pillarless hall overlooking the lake.",
      "Banquet 500, reception 900, theatre 700",
      "Floor area 1,200 m²",
      "Stage, Dance floor",
    ]);
    expect(venueMoreLines(BALLROOM, { withArea: false })).not.toContain("Floor area 1,200 m²");
    const published = { ...BALLROOM, areaSqft: 12_917 };
    expect(venueMoreLines(published, { withArea: true })).toContain(
      "Floor area 12,917 sq ft (1,200 m²)",
    );
  });
});

describe("the rates", () => {
  it("names each with what the amount is for", () => {
    expect(rateLine(ROOM_RATE)).toBe("Room, a night");
    expect(rateLine(VEG_PLATE)).toBe("Veg plate");
    expect(rateLine({ ...ROOM_RATE, itemType: "venue_rental", unit: "per_event" })).toBe(
      "Venue rent, an event",
    );
    expect(rateLine(TAX)).toBe("Taxes");
  });

  it("says under the headline price what it buys", () => {
    expect(headlineUnit(ROOM_RATE)).toBe("a room, a night");
    expect(headlineUnit({ ...ROOM_RATE, itemType: "wedding_package", unit: "per_event" })).toBe(
      "wedding package, an event",
    );
  });

  it("keeps the desk's card short: no plates, five at most", () => {
    const many = Array.from({ length: 7 }, () => ROOM_RATE);
    expect(sideRates(ratesOf("verified"))).toEqual([ROOM_RATE, TAX]);
    expect(sideRates(ratesOf("verified", many))).toHaveLength(5);
  });
});

describe("kitchenLines", () => {
  it("says what the kitchen cooks, then what a plate costs", () => {
    const hotel = detailFixture({
      food: { ...NO_FOOD, cuisines: ["Indian", "Italian"], hasSeparateVegKitchen: true },
      rates: ratesOf("verified", [ROOM_RATE, { ...VEG_PLATE, inclusions: "Two starters" }]),
    });
    expect(kitchenLines(hotel)).toEqual([
      "Indian, Italian. Separate vegetarian kitchen.",
      "Veg, ₹3,200–3,800 a plate: Two starters",
    ]);
  });

  it("gives no plate's price while the rates are on request (AC-04), and nothing when unsaid", () => {
    expect(kitchenLines(detailFixture({ rates: ratesOf("on_request", [VEG_PLATE]) }))).toEqual([]);
  });
});
