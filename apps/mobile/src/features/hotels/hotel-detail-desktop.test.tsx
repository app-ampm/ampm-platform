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

const side = () => within(screen.getByTestId("hotel-detail-side"));

beforeEach(() => {
  mockWindow.width = 1440;
  mockDismissTo.mockClear();
});

describe("HotelDetailScreen at a desk (AHotel)", () => {
  it("sets the hotel's name on its picture, over whether everyone fits and what it costs", async () => {
    await show(HOTEL, { guests: 300 });
    const top = within(screen.getByTestId("hotel-heading"));
    expect(top.getByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(
      top.getByText("5-star hotel in Udaipur, Rajasthan. 84 rooms and two venues."),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "Will 300 of you fit?" })).toBeOnTheScreen();
    expect(side().getByTestId("hotel-headline-price")).toBeOnTheScreen();
    expect(side().getByText(/These are ranges, not a quote/)).toBeOnTheScreen();
  });

  it("fetches the large copy of the first picture, on a phone the middle one", async () => {
    const gallery = [photoOf("1", "The lawn at dusk"), photoOf("2", "The pool")];
    await show(detailFixture({ gallery }));
    const linkOf = (alt: string) => screen.getAllByLabelText(alt)[0]?.props["source"][0];
    const link = (copy: string) =>
      expect.objectContaining({ uri: `https://media.test/${copy}.jpg` });
    expect(linkOf("The lawn at dusk")).toEqual(link("web"));
    await resizeTo(390);
    expect(linkOf("The lawn at dusk")).toEqual(link("medium"));
  });

  it("uses each picture once down the page: three across it, the last behind the question", async () => {
    const gallery = ["1", "2", "3", "4", "5"].map((digit) => photoOf(digit, `Picture ${digit}`));
    await show(detailFixture({ gallery }));
    const strip = within(screen.getByTestId("hotel-strip"));
    for (const name of ["Picture 2", "Picture 3", "Picture 4"])
      expect(strip.getByLabelText(name)).toBeOnTheScreen();
    const closing = within(await screen.findByTestId("hotel-closing"));
    expect(closing.getByLabelText("Picture 5")).toBeOnTheScreen();
  });

  it("lists the rooms in a table, with no column that nobody filled", async () => {
    await show();
    const table = within(screen.getByTestId("hotel-room-table"));
    for (const heading of ["Room", "How many", "Sleeps", "Size"])
      expect(table.getByText(heading)).toBeOnTheScreen();
    expect(table.queryByText("Beds")).toBeNull();
    expect(table.getByText("3 each, 72 in all")).toBeOnTheScreen();
    expect(screen.getByText("Each square is one room.")).toBeOnTheScreen();
  });

  it("opens the photos from the count over the first picture", async () => {
    await show(detailFixture({ gallery: [photoOf("1", "The lawn at dusk"), photoOf("2")] }));
    await fireEvent.press(screen.getByRole("button", { name: "2 photos" }));
    expect(await screen.findByTestId("hotel-pictures-all")).toBeOnTheScreen();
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
  it("keeps the phone's page below it, with the gold button at its foot", async () => {
    mockWindow.width = 768;
    await show();
    expect(screen.queryByTestId("hotel-detail-side")).toBeNull();
    expect(screen.queryByTestId("hotel-closing")).toBeNull();
    expect(screen.getByTestId(`hotel-room-${SUITE.id}`)).toBeOnTheScreen();
    expect(await screen.findByRole("link", { name: "Ask about my dates" })).toBeOnTheScreen();
    await resizeTo(1440);
    expect(screen.getByTestId("hotel-detail-side")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-closing")).toBeOnTheScreen();
  });

  it("keeps the pictures open either way", async () => {
    mockWindow.width = 768;
    await show(detailFixture({ gallery: [photoOf("1", "The lawn at dusk")] }));
    await fireEvent.press(screen.getByRole("button", { name: "1 photo" }));
    await resizeTo(1440);
    expect(await screen.findByTestId("hotel-pictures-all")).toBeOnTheScreen();
  });
});
