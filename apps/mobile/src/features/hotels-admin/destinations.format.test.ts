import {
  destinationPlace,
  destinationRowSummary,
  destinationsTitle,
  hotelCountLabel,
  onWebsiteNote,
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

describe("the page's title and note", () => {
  const shown = destinationListItemFixture({ publicVisible: true });
  const hidden = destinationListItemFixture({ publicVisible: false });

  it("counts the places, and says how many the website has", () => {
    expect(destinationsTitle(undefined)).toBe("Destinations");
    expect(destinationsTitle([shown])).toBe("1 destination");
    expect(destinationsTitle([shown, hidden])).toBe("2 destinations");
    expect(onWebsiteNote([])).toBeUndefined();
    expect(onWebsiteNote([hidden])).toBe("None is on the website yet");
    expect(onWebsiteNote([shown, shown])).toBe("All are on the website");
    expect(onWebsiteNote([shown, hidden])).toBe("One is on the website");
    expect(onWebsiteNote([shown, shown, hidden])).toBe("Two are on the website");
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
