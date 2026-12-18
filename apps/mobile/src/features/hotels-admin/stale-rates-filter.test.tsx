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
import { parseStaleOnly } from "./stale-rates-filter";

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

describe("the catalogue's stale-rates filter (D-233)", () => {
  it("reads freshness=stale from the address, and nothing else", () => {
    expect(parseStaleOnly("stale")).toBe(true);
    expect(parseStaleOnly(["stale"])).toBe(true);
    expect(parseStaleOnly("fresh")).toBe(false);
    expect(parseStaleOnly(undefined)).toBe(false);
  });

  it("asks for the active hotels with stale rates, as the dashboard counts them", async () => {
    const asked: URLSearchParams[] = [];
    await renderWithApi(
      <HotelsListScreen staleOnly />,
      hotelsFetch([hotelStaffViewFixture()], asked),
    );
    await screen.findByTestId("hotels-table");
    // The Demo hotels sheet lists every hotel too; the catalogue's own request carries the filter.
    const filtered = asked.find((params) => params.get("freshness") === "stale");
    expect(filtered?.get("status")).toBe("active");
    await fireEvent.press(screen.getByTestId("hotels-stale-chip"));
    expect(mockSetParams).toHaveBeenCalledWith({ freshness: undefined });
  });

  it("says so when no active hotel has stale rates", async () => {
    await renderWithApi(<HotelsListScreen staleOnly />, hotelsFetch([], []));
    expect(await screen.findByText("No stale rates")).toBeOnTheScreen();
  });

  it("shows no chip and asks for every hotel while the filter is off", async () => {
    const asked: URLSearchParams[] = [];
    await renderWithApi(<HotelsListScreen />, hotelsFetch([hotelStaffViewFixture()], asked));
    await screen.findByTestId("hotels-table");
    expect(screen.queryByTestId("hotels-stale-chip")).toBeNull();
    expect(asked.some((params) => params.has("freshness"))).toBe(false);
  });
});
