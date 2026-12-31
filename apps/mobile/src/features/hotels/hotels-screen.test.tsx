import { AccessibilityInfo, Text } from "react-native";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen } from "../../test/render";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { HotelsScreen } from "./hotels-screen";
import { HAVELI, PAVILION, searchApi, SUBSCRIBER } from "./hotels-screen.fixtures";
import {
  clientMe,
  fail,
  fakeApi,
  offlineFetch,
  ok,
  pageOf,
  pendingFetch,
  renderWithApi,
} from "./hotels.test-utils";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () =>
  jest.requireActual<typeof PortalTestRouter>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockRouter.push(href),
    replace: (href) => mockRouter.replace(href),
    dismissTo: (href) => mockRouter.dismissTo(href),
    back: () => mockRouter.back(),
  }),
);

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const searched = (calls: readonly string[]) =>
  calls.some((call) => call.startsWith("GET /hotels?"));

beforeEach(() => {
  mockWindow.width = 390;
  jest.clearAllMocks();
});

describe("HotelsScreen (Module C)", () => {
  it("opens a phone on the first hotel it found, over the others, each opening its page", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION, HAVELI]).fetch);
    const view = await screen.findByRole("link", { name: "View The Lake Pavilion" });
    expect(screen.getByText("1 more hotel")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: /^Amber Haveli in Jaipur, Rajasthan/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: HAVELI.id },
    });
    await fireEvent.press(view);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: PAVILION.id },
    });
  });

  it("lists what it found as cards at a desk, with how many and their order", async () => {
    mockWindow.width = 1440;
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION, HAVELI]).fetch);
    const card = await screen.findByRole("link", {
      name: /^The Lake Pavilion in Udaipur, Rajasthan/,
    });
    expect(screen.getByText("2 hotels, A to Z")).toBeOnTheScreen();
    await fireEvent.press(card);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: PAVILION.id },
    });
  });

  it("adds the next page under the first (B10)", async () => {
    const api = fakeApi((_method, url) => {
      if (url.pathname === "/me") return ok(clientMe(SUBSCRIBER));
      if (url.pathname !== "/hotels") return undefined;
      return url.searchParams.get("cursor") === "p2"
        ? ok(pageOf([HAVELI]))
        : ok(pageOf([PAVILION], "p2"));
    });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(await screen.findByText("More hotels")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("hotels-load-more"));
    expect(await screen.findByRole("link", { name: /^Amber Haveli in Jaipur/ })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "View The Lake Pavilion" })).toBeOnTheScreen();
    expect(api.calls).toContain("GET /hotels?cursor=p2&limit=50");
  });

  it("speaks how many it found when the search settles (WCAG 4.1.3)", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions");
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION, HAVELI]).fetch);
    await screen.findByText("1 more hotel");
    expect(announce).toHaveBeenCalledWith("2 hotels", { queue: true });
    announce.mockRestore();
  });

  it("leads to the places and to the saved hotels from the tabs over it, on a phone too", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION]).fetch);
    await fireEvent.press(await screen.findByRole("tab", { name: "Places" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Saved" }));
    expect(mockRouter.dismissTo.mock.calls).toEqual([["/hotels/destinations"], ["/hotels/saved"]]);
    // The tab opens the places, so the title needs no button for them.
    expect(screen.queryByRole("button", { name: "Choose a place" })).toBeNull();
  });

  it("offers no saved hotels to an account that keeps none", async () => {
    const me = clientMe(["hotel_discovery"]);
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION], { me }).fetch);
    await screen.findByRole("link", { name: "View The Lake Pavilion" });
    expect(screen.getByRole("tab", { name: "Places" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Saved" })).toBeNull();
  });

  it("says when nothing matches", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([]).fetch);
    expect(await screen.findByText("No hotels found")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });
});

describe("HotelsScreen in every other state", () => {
  it("shows the cards' shapes while the account loads, over the tab bar the route passes", async () => {
    await renderWithApi(<HotelsScreen tabBar={<Text>Tab bar</Text>} />, pendingFetch);
    expect(screen.getByTestId("hotels-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Hotels" })).toBeOnTheScreen();
    expect(screen.getByText("Tab bar")).toBeOnTheScreen();
  });

  it("asks a signed-out client to sign in", async () => {
    await renderWithApi(<HotelsScreen />, fakeApi(() => fail("unauthenticated", 401)).fetch);
    expect(await screen.findByText("Sign in to browse hotels")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/sign-in");
  });

  it("offers to try again when the search or the account cannot be read", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([], { search: fail("internal", 500) }).fetch);
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await renderWithApi(<HotelsScreen />, fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
  });

  it("says when it is offline", async () => {
    await renderWithApi(<HotelsScreen />, offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});

const wedded = clientMe(SUBSCRIBER);
/** Someone AMPM runs a wedding for, with no plan running. */
const onAWedding: typeof wedded = {
  ...wedded,
  entitlements: { ...wedded.entitlements, hotelReach: ["project_hotels"] },
};

describe("HotelsScreen without hotel discovery", () => {
  it("points a client who has not paid to the plans, and never searches", async () => {
    const api = searchApi([PAVILION], { me: clientMe([]) });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(await screen.findByText("Subscribe to unlock hotel discovery")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-filters-button")).toBeNull();
    expect(screen.queryByRole("button", { name: "Choose a place" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Saved" })).toBeNull();
    expect(searched(api.calls)).toBe(false);
    await fireEvent.press(screen.getByRole("link", { name: "See plans" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/portal");
  });

  it("keeps the saved hotels in reach of a plan that ended", async () => {
    const api = searchApi([PAVILION], { me: clientMe(["saved_hotels", "hotel_assistance"]) });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(await screen.findByText("Subscribe to unlock hotel discovery")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Saved" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/hotels/saved");
    expect(searched(api.calls)).toBe(false);
  });

  it("lists a wedding's own hotels to its family, with nothing to search or compare (D-311)", async () => {
    const api = searchApi([PAVILION, HAVELI], { me: onAWedding });
    await renderWithApi(<HotelsScreen />, api.fetch);
    expect(await screen.findByText("Your wedding’s hotels")).toBeOnTheScreen();
    await fireEvent.press(
      await screen.findByRole("link", { name: /^The Lake Pavilion in Udaipur, Rajasthan/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: PAVILION.id },
    });
    expect(screen.queryByTestId("hotels-compare-toggle")).toBeNull();
    expect(screen.queryByTestId("hotel-filters-button")).toBeNull();
    expect(screen.queryByTestId("discovery-tabs")).toBeNull();
  });

  it("says what comes here while the wedding has no hotel", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([], { me: onAWedding }).fetch);
    expect(await screen.findByText("No hotels here yet")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "See plans" })).toBeOnTheScreen();
  });

  it("explains a search the server refuses instead of offering a retry", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([], { search: fail("not_found", 404) }).fetch);
    expect(await screen.findByText("Subscribe to unlock hotel discovery")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
  });
});
