import type { WeddingDetailsView } from "@ampm/core";
import { SEARCH_DEBOUNCE_MS } from "@ampm/ui";

import { act, fireEvent, screen, waitFor } from "../../test/render";
import { HotelSearchBar } from "./hotel-search-bar";
import {
  fakeApi,
  hotelFixture,
  JAIPUR,
  offlineFetch,
  ok,
  pageOf,
  renderWithApi,
  UDAIPUR,
} from "./hotels.test-utils";
import type { HotelSearchChoices } from "./use-hotel-search";
import type { WeddingFacts } from "./use-wedding-facts";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING: WeddingDetailsView | undefined = undefined;
const FACTS: WeddingFacts = {
  places: [
    { ...UDAIPUR, hotelCount: 2 },
    { ...JAIPUR, hotelCount: 1 },
  ],
  wedding: WEDDING,
  dates: "12 to 14 February 2027",
  guests: 160,
  enquiries: [],
};
const START: HotelSearchChoices = { place: "any", name: "", filters: { star: "5" } };
const HAVELI = hotelFixture({ id: "018f0000-0000-7000-8000-00000000cafe", destination: JAIPUR });

/** Two hotels, one of them in Jaipur, narrowed by place as the API does. */
const searchApi = () =>
  fakeApi((_method, url) => {
    if (url.pathname !== "/hotels") return undefined;
    const isJaipur = url.searchParams.get("destinationId") === JAIPUR.id;
    return ok(pageOf(isJaipur ? [HAVELI] : [hotelFixture(), HAVELI]));
  });

async function setup(fetchImpl: typeof fetch = searchApi().fetch, facts: WeddingFacts = FACTS) {
  const onSearch = jest.fn();
  await renderWithApi(
    <HotelSearchBar choices={START} facts={facts} onSearch={onSearch} />,
    fetchImpl,
  );
  return onSearch;
}

beforeEach(() => {
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("HotelSearchBar", () => {
  it("counts what the choices would find before it searches for them", async () => {
    const onSearch = await setup();
    expect(await screen.findByRole("button", { name: "Show 2 hotels" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("hotel-search-place"));
    await fireEvent.press(await screen.findByTestId(`hotel-search-place-option-${JAIPUR.id}`));
    expect(await screen.findByRole("button", { name: "Show 1 hotel" })).toBeOnTheScreen();
    expect(onSearch).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("hotel-search-show"));
    expect(onSearch).toHaveBeenCalledWith({ ...START, place: JAIPUR.id });
  });

  it("offers the client's own number of guests, and keeps the page's other filters", async () => {
    const onSearch = await setup();
    await fireEvent.press(screen.getByTestId("hotel-filter-capacity"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-capacity-option-160"));
    await fireEvent.press(screen.getByTestId("hotel-search-show"));
    expect(onSearch).toHaveBeenCalledWith({
      ...START,
      filters: { star: "5", minGuestCapacity: 160 },
    });
  });

  it("searches by a hotel's name from the keyboard, asking the server once the person pauses", async () => {
    const api = searchApi();
    const onSearch = await setup(api.fetch);
    await screen.findByRole("button", { name: "Show 2 hotels" });
    const named = () => api.calls.filter((call) => call.includes("q="));
    jest.useFakeTimers();
    try {
      const field = screen.getByLabelText("Hotel’s name");
      for (const typed of ["L", "La", "Lake"]) await fireEvent.changeText(field, typed);
      await act(() => jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
      expect(named()).toEqual([]);
      await act(() => jest.advanceTimersByTime(1));
      await waitFor(() => expect(named()).toEqual(["GET /hotels?q=Lake&star=5&limit=50"]));
    } finally {
      jest.useRealTimers();
    }
    await fireEvent(screen.getByLabelText("Hotel’s name"), "submitEditing");
    expect(onSearch).toHaveBeenCalledWith({ ...START, name: "Lake" });
  });

  it("opens the wedding's details from its dates, where there is room for them", async () => {
    await setup();
    await fireEvent.press(screen.getByTestId("hotel-search-dates"));
    expect(mockPush).toHaveBeenCalledWith("/portal/wedding/details");
    await screen.unmount();
    mockWindow.width = 768;
    await setup();
    expect(screen.queryByTestId("hotel-search-dates")).toBeNull();
  });

  it("has no dates to show until the client has decided", async () => {
    await setup(undefined, { ...FACTS, dates: null });
    expect(screen.queryByTestId("hotel-search-dates")).toBeNull();
  });

  it("still searches when the count cannot be read", async () => {
    const onSearch = await setup(offlineFetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Show hotels" }));
    expect(onSearch).toHaveBeenCalledWith(START);
  });
});
