import { Text } from "react-native";

import type { DestinationBrowseItem } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen } from "../../test/render";
import { HotelDestinationsScreen } from "./hotel-destinations-screen";
import {
  clientMe,
  fail,
  fakeApi,
  JAIPUR,
  offlineFetch,
  ok,
  pageOf,
  pendingFetch,
  renderWithApi,
  UDAIPUR,
} from "./hotels.test-utils";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

let mockSignedIn = false;
jest.mock("@/lib/session", () => ({
  ...jest.requireActual<object>("@/lib/session"),
  useIsSignedIn: () => mockSignedIn,
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const UDAIPUR_D: DestinationBrowseItem = { ...UDAIPUR, hotelCount: 5 };
const JAIPUR_D: DestinationBrowseItem = { ...JAIPUR, hotelCount: 1 };
const GOA_D: DestinationBrowseItem = {
  ...UDAIPUR,
  id: "018f0000-0000-7000-8000-0000000000a1",
  name: "Goa",
  slug: "goa",
  state: "Goa",
  hotelCount: 2,
};

function placesApi(
  items: readonly DestinationBrowseItem[],
  me = clientMe(["hotel_discovery", "saved_hotels"]),
) {
  return fakeApi((method, url) => {
    if (url.pathname === "/me") return ok(me);
    if (url.pathname === "/hotels/saved") return ok(pageOf([]));
    return method === "GET" && url.pathname === "/hotels/destinations" ? ok({ items }) : undefined;
  });
}

beforeEach(() => {
  mockWindow.width = 390;
  mockSignedIn = false;
  jest.clearAllMocks();
});

describe("HotelDestinationsScreen (CP-02)", () => {
  it("counts the hotels and the places under its title and opens one from its card, which says it all", async () => {
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D, JAIPUR_D]).fetch);
    expect(screen.getByRole("header", { name: "Where in India?" })).toBeOnTheScreen();
    expect(await screen.findByText("6 hotels, in two places")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Jaipur, 1 hotel, Rajasthan" })).toBeOnTheScreen();
    expect(screen.getByTestId("photo-lake", { includeHiddenElements: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Udaipur, 5 hotels, Rajasthan" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/destinations/[id]",
      params: { id: UDAIPUR.id, name: "Udaipur" },
    });
  });

  it.each([
    [390, [1, 1, 1]],
    [768, [2, 2]],
    [1440, [3]],
  ])("sets the cards in as many columns as %i holds, the last row padded", async (width, rows) => {
    mockWindow.width = width;
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D, JAIPUR_D, GOA_D]).fetch);
    const tiles = await screen.findByTestId("destination-tiles");
    expect(
      tiles.children.map((row) => (typeof row === "string" ? 0 : row.children.length)),
    ).toEqual(rows);
  });

  it("narrows the places to a region and back, saying which is on", async () => {
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D, JAIPUR_D, GOA_D]).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Goa, 1" }));
    expect(screen.getByRole("button", { name: "Goa, 1" })).toBeSelected();
    expect(screen.getByRole("link", { name: "Goa, 2 hotels, Goa" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /^Udaipur/ })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "All, 3" }));
    expect(screen.getByRole("link", { name: /^Udaipur/ })).toBeOnTheScreen();
  });

  it("offers to look into another place, to a client who may chat with AMPM", async () => {
    mockSignedIn = true;
    const chatter = clientMe(["hotel_discovery", "live_chat"]);
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D], chatter).fetch);
    expect(await screen.findByRole("link", { name: "Ask about another place" })).toBeOnTheScreen();
    await screen.unmount();
    mockSignedIn = false;
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D]).fetch);
    await screen.findByRole("link", { name: /^Udaipur/ });
    expect(screen.queryByText("Thinking of somewhere else?")).toBeNull();
  });

  it("offers no regions when they would only name the places again", async () => {
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D, GOA_D]).fetch);
    await screen.findByRole("link", { name: /^Udaipur/ });
    expect(screen.queryByLabelText("Regions")).toBeNull();
    await screen.unmount();
    await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D, JAIPUR_D]).fetch);
    await screen.findByRole("link", { name: /^Udaipur/ });
    expect(screen.queryByLabelText("Regions")).toBeNull();
  });

  it.each([390, 1440])(
    "stands among the hotel pages' tabs at %i, with no way back",
    async (width) => {
      mockWindow.width = width;
      await renderWithApi(<HotelDestinationsScreen />, placesApi([UDAIPUR_D]).fetch);
      expect(await screen.findByTestId("discovery-tabs")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: uiCopy.screenHeader.back })).toBeNull();
    },
  );
});

describe("HotelDestinationsScreen in every other state", () => {
  it("shows the cards' shapes while the places load, over the tab bar the route passes", async () => {
    await renderWithApi(<HotelDestinationsScreen tabBar={<Text>Tab bar</Text>} />, pendingFetch);
    expect(screen.getByTestId("destinations-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Where in India?" })).toBeOnTheScreen();
    expect(screen.getByText("Tab bar")).toBeOnTheScreen();
  });

  it("says so when there are no places", async () => {
    await renderWithApi(<HotelDestinationsScreen />, placesApi([]).fetch);
    expect(await screen.findByText("No places yet")).toBeOnTheScreen();
  });

  it("asks a signed-out client to sign in", async () => {
    await renderWithApi(
      <HotelDestinationsScreen />,
      fakeApi(() => fail("unauthenticated", 401)).fetch,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Sign in" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/sign-in");
  });

  it("points an account without hotel discovery to the plans' words, with no retry", async () => {
    await renderWithApi(<HotelDestinationsScreen />, fakeApi(() => undefined).fetch);
    expect(await screen.findByText("Subscribe to unlock hotel discovery")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
  });

  it("offers to try again when the API fails, and says when it is offline", async () => {
    await renderWithApi(<HotelDestinationsScreen />, fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await renderWithApi(<HotelDestinationsScreen />, offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});
