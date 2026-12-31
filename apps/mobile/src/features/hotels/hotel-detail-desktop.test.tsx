import type * as ReactModule from "react";

import type { DestinationBrowseItem, HotelDetailView } from "@ampm/core";

import { act, fireEvent, screen, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { BALLROOM, photoOf, ratesOf, SUITE, TERRACE } from "./hotel-page.fixtures";
import { SUBSCRIBER } from "./hotels-screen.fixtures";
import {
  clientMe,
  detailFixture,
  fakeApi,
  HOTEL_ID,
  NO_FOOD,
  ok,
  pageOf,
  renderWithApi,
  UDAIPUR,
} from "./hotels.test-utils";

const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    dismissTo: mockDismissTo,
  }),
}));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does, and nothing above them.
 */
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

/** Resizes the window, telling every component that reads it. */
async function resizeTo(width: number) {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

const HOTEL = detailFixture({
  rates: ratesOf("verified"),
  venues: [BALLROOM, TERRACE],
  rooms: [SUITE],
  food: { ...NO_FOOD, cuisines: ["Indian"] },
  facilities: ["Spa"],
});

interface Around {
  readonly places?: readonly DestinationBrowseItem[];
  readonly guests?: number;
}

/** The hotel for a client who may save and ask, and what AMPM knows of their wedding. */
async function show(hotel: HotelDetailView = HOTEL, { places = [], guests }: Around = {}) {
  const enquiries = guests === undefined ? [] : [{ ...ENQUIRY, guestEstimate: guests }];
  const api = fakeApi((_method, url) => {
    if (url.pathname === `/hotels/${HOTEL_ID}`) return ok(hotel);
    if (url.pathname === "/me") return ok(clientMe([...SUBSCRIBER, "hotel_assistance"]));
    if (url.pathname === "/hotels/destinations") return ok({ items: places });
    return url.pathname === "/consultancy/enquiries" ? ok(pageOf(enquiries)) : undefined;
  });
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByRole("header", { name: hotel.name });
}

const main = () => within(screen.getByTestId("hotel-detail-main"));
const side = () => within(screen.getByTestId("hotel-detail-side"));
const tab = (name: string) => screen.getByRole("tab", { name });

beforeEach(() => {
  mockWindow.width = 1440;
  mockDismissTo.mockClear();
});

describe("HotelDetailScreen at a desk (Portal-Hotel)", () => {
  it("sets the pictures across the page, over the hotel's card and the one with its costs", async () => {
    await show();
    expect(screen.getByTestId("hotel-mosaic")).toBeOnTheScreen();
    expect(main().getByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(main().getByText("Udaipur, Rajasthan, 5-star")).toBeOnTheScreen();
    expect(side().getByText("₹18,000–24,000")).toBeOnTheScreen();
    expect(side().getByText(/These are ranges, not a quote/)).toBeOnTheScreen();
  });

  it("fetches the large copy of the first picture alone, and none on a phone", async () => {
    const gallery = [photoOf("1", "The lawn at dusk"), photoOf("2", "The pool")];
    await show(detailFixture({ gallery }));
    const linkOf = (alt: string) => screen.getAllByLabelText(alt)[0]?.props["source"][0];
    const link = (copy: string) =>
      expect.objectContaining({ uri: `https://media.test/${copy}.jpg` });
    expect([linkOf("The lawn at dusk"), linkOf("The pool")]).toEqual([link("web"), link("medium")]);
    await resizeTo(390);
    expect(linkOf("The lawn at dusk")).toEqual(link("medium"));
  });

  it("opens on the venues in a table, with what the kitchen cooks under it", async () => {
    await show(HOTEL, { guests: 300 });
    expect(tab("Venues")).toBeSelected();
    const table = within(screen.getByTestId("hotel-venue-table"));
    for (const heading of ["Venue", "Kind", "Holds", "Floor area"])
      expect(table.getByText(heading)).toBeOnTheScreen();
    expect(table.getByText("The Durbar Ballroom")).toBeOnTheScreen();
    expect(table.getByText("Ballroom, indoor")).toBeOnTheScreen();
    expect(table.getByText("1,200 m²")).toBeOnTheScreen();
    // Whether everyone fits is said in words beside the number, never by colour alone.
    expect(await table.findByText("fits 300")).toBeOnTheScreen();
    expect(table.getByText("smaller function")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-kitchen")).toBeOnTheScreen();
  });

  it("puts what the table has no column for under it, in the hotel's words", async () => {
    await show();
    const notes = within(screen.getByTestId("hotel-venue-notes"));
    expect(notes.getByText("A pillarless hall overlooking the lake.")).toBeOnTheScreen();
    expect(notes.getByText("Banquet 500, reception 900, theatre 700")).toBeOnTheScreen();
  });

  it("shows only the picked part, and keeps the costs beside it", async () => {
    await show();
    await fireEvent.press(tab("Rooms"));
    expect(screen.getByTestId("hotel-rooms")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-venue-table")).toBeNull();
    expect(side().getByText("₹18,000–24,000")).toBeOnTheScreen();
    await fireEvent.press(tab("Rates"));
    expect(main().getByText("Breakfast for two")).toBeOnTheScreen();
  });

  it("opens the photos from the count over the first picture", async () => {
    await show(detailFixture({ gallery: [photoOf("1", "The lawn at dusk"), photoOf("2")] }));
    await fireEvent.press(screen.getByRole("button", { name: "All 2 photos" }));
    expect(tab("Photos")).toBeSelected();
  });

  it("goes up to the hotels in the same place, saying how many there are when it knows", async () => {
    await show();
    await fireEvent.press(screen.getByRole("link", { name: "Hotels in Udaipur" }));
    expect(mockDismissTo).toHaveBeenCalledWith({
      pathname: "/hotels",
      params: { destinationId: UDAIPUR.id },
    });
    await screen.unmount();
    await show(HOTEL, { places: [{ ...UDAIPUR, hotelCount: 2 }] });
    expect(await screen.findByRole("link", { name: "2 hotels in Udaipur" })).toBeOnTheScreen();
  });

  it("shows no amount anywhere for rates on request (AC-04)", async () => {
    await show(detailFixture());
    expect(side().getByText(/shares its prices on request/)).toBeOnTheScreen();
    expect(screen.queryByText(/₹/)).toBeNull();
  });
});

describe("HotelDetailScreen across 1024", () => {
  it("keeps the picked tab either way", async () => {
    mockWindow.width = 768;
    await show();
    await fireEvent.press(tab("Rooms"));
    await resizeTo(1440);
    expect(screen.getByTestId("hotel-mosaic")).toBeOnTheScreen();
    expect(tab("Rooms")).toBeSelected();
    await resizeTo(768);
    expect(screen.queryByTestId("hotel-mosaic")).toBeNull();
    expect(tab("Rooms")).toBeSelected();
    expect(screen.getByTestId("hotel-rooms")).toBeOnTheScreen();
  });

  it("opens each size on its own first tab until the client picks one", async () => {
    mockWindow.width = 768;
    await show();
    expect(tab("Costs")).toBeSelected();
    await resizeTo(1440);
    expect(tab("Venues")).toBeSelected();
  });

  it("keeps the phone's page, with its price in the bar, below 1024", async () => {
    mockWindow.width = 768;
    await show();
    expect(screen.queryByTestId("hotel-detail-side")).toBeNull();
    expect(screen.getAllByText("₹18–24K").length).toBeGreaterThan(0);
    expect(await screen.findByRole("link", { name: "Ask about my dates" })).toBeOnTheScreen();
  });
});
