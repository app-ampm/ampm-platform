import { externalHttpUrl, hotelMapUrl, hotelStreetViewUrl } from "./hotels.format";
import { hotelFixture } from "./hotels.test-utils";

/* The hotel's links out of the app (B13 / B14 / CP-05): only addresses that are safe to open. */

describe("hotelMapUrl", () => {
  const MAPS = "https://www.google.com/maps/search/?api=1&query=";

  it("opens the hotel's own Google Maps link first", () => {
    const access = { mapsUrl: "https://maps.app.goo.gl/abc" };
    expect(hotelMapUrl({ ...hotelFixture(), access })).toBe("https://maps.app.goo.gl/abc");
  });

  it("searches for the hotel's name and address when it has no link", () => {
    expect(hotelMapUrl(hotelFixture())).toBe(
      `${MAPS}${encodeURIComponent("The Lake Pavilion, Lake Road, Udaipur")}`,
    );
  });

  it("has nothing to map to without a link or an address, whatever its Street View", () => {
    expect(hotelMapUrl(hotelFixture({ address: null }))).toBeNull();
    const streetViewRef = "https://maps.app.goo.gl/abc";
    expect(hotelMapUrl(hotelFixture({ streetViewRef, address: null }))).toBeNull();
  });
});

describe("hotelStreetViewUrl (D-248)", () => {
  it("opens a Google Maps link, trimmed", () => {
    const link =
      "https://www.google.com/maps/@24.57,73.68,3a,75y,90t/data=!3m6!1e1!3m4!1sSynthetic";
    expect(hotelStreetViewUrl(hotelFixture({ streetViewRef: ` ${link} ` }))).toBe(link);
  });

  it.each([null, "   ", "24.5760,73.6833", "https://example.com/maps", "javascript:alert(1)"])(
    "offers none for %p",
    (streetViewRef) => {
      expect(hotelStreetViewUrl(hotelFixture({ streetViewRef }))).toBeNull();
    },
  );
});

describe("externalHttpUrl", () => {
  it("passes an http or https URL through, trimmed", () => {
    expect(externalHttpUrl("https://hotel.example")).toBe("https://hotel.example");
    expect(externalHttpUrl("HTTP://hotel.example")).toBe("HTTP://hotel.example");
    expect(externalHttpUrl("  https://hotel.example  ")).toBe("https://hotel.example");
  });

  it("drops a dangerous or non-http scheme, and blank or null", () => {
    expect(externalHttpUrl("javascript:alert(1)")).toBeNull();
    expect(externalHttpUrl("data:text/html,<script>")).toBeNull();
    expect(externalHttpUrl("tel:+911234567890")).toBeNull();
    expect(externalHttpUrl("evilapp://open")).toBeNull();
    expect(externalHttpUrl("www.hotel.example")).toBeNull();
    expect(externalHttpUrl("   ")).toBeNull();
    expect(externalHttpUrl(null)).toBeNull();
  });
});
