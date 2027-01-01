import {
  destinationPlace,
  destinationRegion,
  destinationRowSummary,
  destinationsNote,
  hotelCountLabel,
  searchDestinations,
} from "./destinations.format";
import { destinationListItemFixture } from "./hotels-admin.test-utils";

describe("destinationPlace", () => {
  it("joins region, state and country, skipping blanks", () => {
    expect(destinationPlace({ region: "Mewar", state: "Rajasthan", country: "India" })).toBe(
      "Mewar, Rajasthan, India",
    );
    expect(destinationPlace({ region: null, state: " ", country: "India" })).toBe("India");
  });
});

describe("hotelCountLabel", () => {
  it("counts the hotels in words", () => {
    expect(hotelCountLabel(0)).toBe("No hotels yet");
    expect(hotelCountLabel(1)).toBe("1 hotel");
    expect(hotelCountLabel(12)).toBe("12 hotels");
  });
});

describe("destinationRowSummary", () => {
  it("reads the name, the place, the status and the hotel count", () => {
    expect(destinationRowSummary(destinationListItemFixture())).toBe(
      "Udaipur, Rajasthan, India, active, 3 hotels",
    );
  });
});

describe("the page's note", () => {
  const shown = destinationListItemFixture({ publicVisible: true, hotelCount: 3 });
  const hidden = destinationListItemFixture({ publicVisible: false, hotelCount: 0 });

  it("counts the places and their hotels, and says how many the website has", () => {
    expect(destinationsNote(undefined)).toBeUndefined();
    expect(destinationsNote([])).toBeUndefined();
    expect(destinationsNote([hidden])).toBe("One place, 0 hotels. None is on the website yet.");
    expect(destinationsNote([shown, shown])).toBe("Two places, 6 hotels. All are on the website.");
    expect(destinationsNote([shown, hidden])).toBe("Two places, 3 hotels. One is on the website.");
  });
});

describe("destinationRegion", () => {
  it("says a name once, and the country only outside India", () => {
    const at = (region: string | null, state: string | null, country = "India") =>
      destinationRegion({ region, state, country });
    expect(at("Mewar", "Rajasthan")).toBe("Mewar, Rajasthan");
    expect(at("Goa", "Goa")).toBe("Goa");
    expect(at("Bali", null, "Indonesia")).toBe("Bali, Indonesia");
    expect(at(null, null)).toBe("—");
  });
});

describe("searchDestinations", () => {
  it("finds a place by its name or its state, in any case", () => {
    const goa = destinationListItemFixture({ name: "North Goa", state: "Goa" });
    const udaipur = destinationListItemFixture();
    expect(searchDestinations([goa, udaipur], " ")).toHaveLength(2);
    expect(searchDestinations([goa, udaipur], "goa")).toEqual([goa]);
    expect(searchDestinations([goa, udaipur], "RAJAS")).toEqual([udaipur]);
  });
});
