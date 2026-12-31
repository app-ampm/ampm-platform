import { SEARCH_DEBOUNCE_MS } from "@ampm/ui";

import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { HotelsScreen } from "./hotels-screen";
import { HAVELI, PAVILION, searchApi, SUBSCRIBER, WEDDING } from "./hotels-screen.fixtures";
import { clientMe, fakeApi, JAIPUR, ok, pageOf, renderWithApi, UDAIPUR } from "./hotels.test-utils";

jest.mock("expo-router", () =>
  jest
    .requireActual<typeof PortalTestRouter>("../portal/portal.test-router")
    .expoRouterStub({ push: () => {}, dismissTo: () => {} }),
);

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const PLACES = [
  { ...UDAIPUR, hotelCount: 1 },
  { ...JAIPUR, hotelCount: 1 },
];
/** A client whose plan also lets them ask AMPM, so their enquiries say how many are coming. */
const ASKER = clientMe([...SUBSCRIBER, "hotel_assistance"]);

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

async function openFilters() {
  await screen.findByRole("link", { name: /^The Lake Pavilion/ });
  await fireEvent.press(screen.getByTestId("hotel-filters-button"));
}

beforeEach(() => {
  mockWindow.width = 390;
});

describe("searching on a phone (App-Search)", () => {
  it("starts from the place and the guests the page before it passed on", async () => {
    const api = searchApi([PAVILION, HAVELI], { places: PLACES });
    const start = { destinationId: JAIPUR.id, guests: 300 };
    await renderWithApi(<HotelsScreen start={start} />, api.fetch);
    expect(await screen.findByRole("header", { name: "Jaipur" })).toBeOnTheScreen();
    expect(await screen.findByText("300 guests, 1 hotel")).toBeOnTheScreen();
    expect(api.calls).toContain(
      `GET /hotels?destinationId=${JAIPUR.id}&minGuestCapacity=300&limit=50`,
    );
  });

  it("says when the wedding is, and offers the client's own number of guests as a switch", async () => {
    const enquiries = [{ ...ENQUIRY, guestEstimate: 160 }];
    const api = searchApi([PAVILION], { me: ASKER, wedding: WEDDING, enquiries });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(await screen.findByText("12 to 14 February 2027, 1 hotel")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Holds 160+" }));
    await waitFor(() => expect(api.calls).toContain("GET /hotels?minGuestCapacity=160&limit=50"));
    expect(
      await screen.findByText("12 to 14 February 2027, 160 guests, 1 hotel"),
    ).toBeOnTheScreen();
  });

  it("tells each card how many are coming, so it says whether they fit", async () => {
    const enquiries = [{ ...ENQUIRY, guestEstimate: 1000 }];
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION], { me: ASKER, enquiries }).fetch);
    expect(
      await screen.findByRole("link", { name: /Holds 900, too small for 1,000$/ }),
    ).toBeOnTheScreen();
  });

  it("switches a filter on from the chips and carries it to the search", async () => {
    const api = searchApi([PAVILION]);
    await renderWithApi(<HotelsScreen />, api.fetch);
    await screen.findByText("1 hotel");
    await press("Rates checked");
    await waitFor(() => expect(api.calls).toContain("GET /hotels?verifiedRatesOnly=true&limit=50"));
    expect(screen.getByRole("button", { name: "Filters, 1 on" })).toBeOnTheScreen();
    await press("Rates checked");
    await press("Outdoor venue");
    await waitFor(() => expect(api.calls).toContain("GET /hotels?venueSetting=outdoor&limit=50"));
  });

  it("applies the sheet's choices as they are made, and its button closes over what they found", async () => {
    const api = searchApi([PAVILION, HAVELI], { places: PLACES });
    await renderWithApi(<HotelsScreen />, api.fetch);
    await openFilters();
    await fireEvent.press(await screen.findByTestId("hotel-filter-venue-option-indoor"));
    await fireEvent.press(screen.getByTestId("hotel-filter-sort-option-recently_verified"));
    await fireEvent.press(screen.getByTestId(`hotel-search-place-option-${UDAIPUR.id}`));
    await waitFor(() =>
      expect(api.calls).toContain(
        `GET /hotels?destinationId=${UDAIPUR.id}&venueSetting=indoor&sort=recently_verified&limit=50`,
      ),
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Show 1 hotel" }));
    expect(screen.queryByText("Star rating")).toBeNull();
    expect(screen.getByRole("header", { name: "Udaipur" })).toBeOnTheScreen();
    // The order is not a filter, so it is not counted among them.
    expect(screen.getByRole("button", { name: "Filters, 1 on" })).toBeOnTheScreen();
  });

  it("asks the server for a name once the person pauses, not once per letter", async () => {
    const api = searchApi([PAVILION]);
    await renderWithApi(<HotelsScreen />, api.fetch);
    await openFilters();
    const field = await screen.findByLabelText("Hotel’s name");
    const named = () => api.calls.filter((call) => call.includes("q="));
    jest.useFakeTimers();
    try {
      for (const typed of ["L", "La", "Lak", " Lake "]) await fireEvent.changeText(field, typed);
      await act(() => jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
      expect(named()).toEqual([]);
      await act(() => jest.advanceTimersByTime(1));
      await waitFor(() => expect(named()).toEqual(["GET /hotels?q=Lake&limit=50"]));
    } finally {
      jest.useRealTimers();
    }
  });

  it("offers to clear the filters when none match, keeps them in reach, and restores the hotels", async () => {
    const api = fakeApi((_method, url) => {
      if (url.pathname === "/me") return ok(clientMe(SUBSCRIBER));
      if (url.pathname !== "/hotels") return undefined;
      // Nothing is that good; without the filter the one hotel shows.
      return ok(pageOf(url.searchParams.has("star") ? [] : [PAVILION]));
    });
    await renderWithApi(<HotelsScreen />, api.fetch);
    await screen.findByText("1 hotel");
    await press("5-star");
    expect(await screen.findByText("No hotels match these filters")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "5-star" })).toBeSelected();
    await press("Clear filters");
    expect(await screen.findByRole("link", { name: /^The Lake Pavilion/ })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "5-star" })).not.toBeSelected();
  });
});

describe("searching at a desk (Portal-Search)", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
  });

  it("changes the page only when the gold button is pressed", async () => {
    const api = searchApi([PAVILION, HAVELI], { places: PLACES });
    await renderWithApi(<HotelsScreen />, api.fetch);
    await screen.findByRole("link", { name: /^Amber Haveli/ });
    await fireEvent.press(screen.getByTestId("hotel-search-place"));
    await fireEvent.press(await screen.findByTestId(`hotel-search-place-option-${UDAIPUR.id}`));
    const show = await screen.findByRole("button", { name: "Show 1 hotel" });
    expect(screen.getByRole("link", { name: /^Amber Haveli/ })).toBeOnTheScreen();
    await fireEvent.press(show);
    await waitFor(() => expect(screen.queryByRole("link", { name: /^Amber Haveli/ })).toBeNull());
    expect(screen.getByRole("link", { name: /^The Lake Pavilion/ })).toBeOnTheScreen();
  });

  it("opens the rest behind More filters, counts them there, and says the order in words", async () => {
    const api = searchApi([PAVILION, HAVELI]);
    await renderWithApi(<HotelsScreen />, api.fetch);
    const toolbar = within(await screen.findByTestId("hotels-toolbar"));
    expect(toolbar.getByText("Best fit first")).toBeOnTheScreen();
    await fireEvent.press(toolbar.getByRole("button", { name: "More filters" }));
    expect(await screen.findByText("Hotel size")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("hotel-filter-rooms-option-100"));
    await fireEvent.press(screen.getByTestId("hotel-filter-sort-option-name"));
    await fireEvent.press(screen.getByTestId("hotel-filter-sheet-done"));
    await waitFor(() => expect(api.calls).toContain("GET /hotels?minRooms=100&sort=name&limit=50"));
    expect(toolbar.getByRole("button", { name: "More filters, 1" })).toBeOnTheScreen();
    expect(toolbar.getByText("Name, A to Z")).toBeOnTheScreen();
  });
});
