import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelsListScreen } from "./hotels-list-screen";
import {
  destinationListItemFixture,
  hotelStaffViewFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";
import { catalogueQuery, NO_CATALOGUE_FILTERS, parseFreshness } from "./hotel-catalogue-filters";

const mockSetParams = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: mockSetParams,
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

/** The catalogue's calls, recording each hotel list's query string. */
function hotelsFetch(
  items: ReturnType<typeof hotelStaffViewFixture>[],
  asked: URLSearchParams[],
): FetchFn {
  const routes = routedFetch({
    "/hotels-admin/hotels": () => ok({ items, nextCursor: null }),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/me": () => ok(staffMeFixture(["HT"])),
  });
  return (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/hotels-admin/hotels")) asked.push(url.searchParams);
    return routes(input, init);
  };
}

beforeEach(() => mockSetParams.mockClear());

describe("the catalogue's filters (TW-21; D-233, D-235)", () => {
  it("reads a freshness from the address, and nothing else", () => {
    expect(parseFreshness("stale")).toBe("stale");
    expect(parseFreshness(["any_stale"])).toBe("any_stale");
    expect(parseFreshness("fresh")).toBeNull();
    expect(parseFreshness(undefined)).toBeNull();
  });

  it("asks for active hotels only with stale rates and no status chosen", () => {
    expect(catalogueQuery(NO_CATALOGUE_FILTERS, "stale")).toEqual({
      freshness: "stale",
      status: "active",
    });
    expect(catalogueQuery({ destinationId: "any", status: "draft" }, "stale")).toEqual({
      freshness: "stale",
      status: "draft",
    });
    expect(catalogueQuery({ destinationId: "d1", status: "any" }, "never_verified")).toEqual({
      destinationId: "d1",
      freshness: "never_verified",
    });
    expect(catalogueQuery(NO_CATALOGUE_FILTERS, null)).toEqual({});
  });

  it("asks for the active hotels with stale rates, as the dashboard counts them", async () => {
    const asked: URLSearchParams[] = [];
    await renderWithApi(
      <HotelsListScreen freshness="stale" />,
      hotelsFetch([hotelStaffViewFixture()], asked),
    );
    await screen.findByTestId("hotels-table");
    // The Demo hotels sheet lists every hotel too; the catalogue's own request carries the filter.
    const filtered = asked.find((params) => params.get("freshness") === "stale");
    expect(filtered?.get("status")).toBe("active");
    expect(screen.getByTestId("hotels-freshness-note")).toHaveTextContent(/rate card past/);
    await fireEvent.press(screen.getByTestId("hotels-filter-clear"));
    expect(mockSetParams).toHaveBeenCalledWith({ freshness: undefined });
  });

  it("sets a freshness in the address and a status on the screen", async () => {
    const asked: URLSearchParams[] = [];
    await renderWithApi(<HotelsListScreen />, hotelsFetch([hotelStaffViewFixture()], asked));
    await screen.findByTestId("hotels-table");
    expect(screen.queryByTestId("hotels-filter-clear")).toBeNull();
    await fireEvent.press(screen.getByTestId("hotels-filter-freshness"));
    await fireEvent.press(await screen.findByTestId("hotels-filter-freshness-option-any_stale"));
    expect(mockSetParams).toHaveBeenCalledWith({ freshness: "any_stale" });
    await fireEvent.press(screen.getByTestId("hotels-filter-status"));
    await fireEvent.press(await screen.findByTestId("hotels-filter-status-option-draft"));
    await screen.findByTestId("hotels-filter-clear");
    expect(asked.some((params) => params.get("status") === "draft")).toBe(true);
  });

  it("says so when no active hotel has stale rates", async () => {
    await renderWithApi(<HotelsListScreen freshness="stale" />, hotelsFetch([], []));
    expect(await screen.findByText("No stale rates")).toBeOnTheScreen();
  });

  it("offers to clear the filters when none match", async () => {
    await renderWithApi(<HotelsListScreen freshness="never_verified" />, hotelsFetch([], []));
    expect(await screen.findByTestId("hotels-none-match")).toBeOnTheScreen();
  });

  it("asks for every hotel while no filter is set", async () => {
    const asked: URLSearchParams[] = [];
    await renderWithApi(<HotelsListScreen />, hotelsFetch([hotelStaffViewFixture()], asked));
    await screen.findByTestId("hotels-table");
    expect(asked.some((params) => params.has("freshness"))).toBe(false);
  });
});
