import {
  HOTEL_RECORD_TABS,
  hotelRecordFacts,
  hotelRecordSection,
  hotelGuests,
  visibleHotelRecordTabs,
} from "./hotel-record.format";
import { hotelStaffDetailViewFixture, venueViewFixture } from "./hotels-admin.test-utils";

const holds = (...keys: string[]) => ({ can: (key: string) => keys.includes(key) });
const labels = (tabs: readonly { readonly label: string }[]) => tabs.map((tab) => tab.label);

describe("hotel-record.format", () => {
  it("offers the five sections that have a page, in the board's order", () => {
    expect(labels(HOTEL_RECORD_TABS)).toEqual([
      "About",
      "Rates",
      "Photos",
      "Past weddings",
      "Files",
    ]);
  });

  it("shows a tab only to a role that reads its page (permission-matrix §5.3)", () => {
    expect(labels(visibleHotelRecordTabs(holds(), "details"))).toEqual(["About"]);
    expect(
      labels(
        visibleHotelRecordTabs(
          holds("hotels.rate_cards_rate_items.read", "hotels.hotel_documents.read"),
          "details",
        ),
      ),
    ).toEqual(["About", "Rates", "Files"]);
  });

  it("keeps the open section's tab in the strip before the person's grants are known", () => {
    expect(labels(visibleHotelRecordTabs(holds(), "documents"))).toContain("Files");
  });

  it("reads a tab's value back as a section, and nothing else", () => {
    expect(hotelRecordSection("rates")).toBe("rates");
    expect(hotelRecordSection("documents")).toBe("documents");
    expect(hotelRecordSection("menus")).toBeUndefined();
  });

  it("says where the hotel is, how many rooms it has and how many its largest venue holds", () => {
    const hotel = hotelStaffDetailViewFixture({
      locality: "Lake Pichola",
      totalRooms: 80,
      venues: [
        venueViewFixture({ capacityBanquet: 300 }),
        venueViewFixture({ capacityBanquet: 1200 }),
      ],
    });
    expect(hotelRecordFacts(hotel)).toBe("Lake Pichola, Udaipur. 80 rooms, holds 1,200.");
  });

  it("counts a standing reception too, as clients and the search do", () => {
    const venues = [
      venueViewFixture({ capacityBanquet: 320, capacityReception: null }),
      venueViewFixture({ capacityBanquet: null, capacityReception: 450, capacityTheatre: 600 }),
    ];
    const hotel = hotelStaffDetailViewFixture({ locality: null, totalRooms: 90, venues });
    expect(hotelRecordFacts(hotel)).toBe("Udaipur. 90 rooms, holds 450.");
  });

  it("leaves out a size the hotel has not given", () => {
    const venues = [venueViewFixture({ capacityBanquet: null, capacityReception: null })];
    expect(hotelGuests(venues)).toBeNull();
    const hotel = hotelStaffDetailViewFixture({ locality: null, totalRooms: null, venues });
    expect(hotelRecordFacts(hotel)).toBe("Udaipur");
    expect(hotelRecordFacts({ ...hotel, totalRooms: 1 })).toBe("Udaipur. 1 room.");
  });
});
