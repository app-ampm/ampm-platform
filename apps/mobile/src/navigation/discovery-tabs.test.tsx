import { ME_QUERY_KEY } from "@ampm/api-client";
import type { EntitlementModule, MeResponse } from "@ampm/core";

import { FORT, HAVELI, PAVILION, searchApi } from "../features/hotels/hotels-screen.fixtures";
import {
  clientMe,
  DEMO,
  hotelFixture,
  pendingFetch,
  savedFixture,
} from "../features/hotels/hotels.test-utils";
import { renderWithApi } from "../test/api";
import { fireEvent, screen, waitFor } from "../test/render";
import { compareHref, DiscoveryTabs, type DiscoveryPage } from "./discovery-tabs";

const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ dismissTo: mockDismissTo }) }));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const SAVED = [PAVILION, HAVELI, FORT].map((hotel, index) =>
  savedFixture(hotel, `018f0000-0000-7000-8000-0000000000a${index + 1}`),
);
/** Someone of AMPM's own, who reaches the hotels from the staff areas. */
const STAFF: MeResponse["principal"] = {
  type: "staff",
  userId: "018f0000-0000-7000-8000-0000000000d3",
  name: "Meera Iyer",
  email: "meera@example.com",
  phone: null,
  status: "active",
  lastLoginAt: null,
};
const FULL: readonly EntitlementModule[] = ["hotel_discovery", "saved_hotels", "hotel_assistance"];

const show = (me: MeResponse, current: DiscoveryPage = "search") =>
  renderWithApi(<DiscoveryTabs current={current} />, searchApi([], { me, saved: SAVED }).fetch);

/** Nothing is drawn once the account is known: before then there would be nothing to see either way. */
async function expectNoTabs(me: MeResponse) {
  const queryClient = await show(me);
  await waitFor(() => expect(queryClient.getQueryState(ME_QUERY_KEY)?.status).toBe("success"));
  expect(screen.queryByTestId("discovery-tabs")).toBeNull();
}

beforeEach(() => {
  mockWindow.width = 1440;
  mockDismissTo.mockClear();
});

describe("compareHref", () => {
  it("goes straight to the side by side for the two to four hotels it can hold", () => {
    expect(compareHref(SAVED)).toEqual({
      pathname: "/hotels/compare",
      params: { ids: `${PAVILION.id},${HAVELI.id},${FORT.id}` },
    });
  });

  it("goes to the saved hotels, to pick, when there are too few or too many", () => {
    expect(compareHref([])).toBe("/hotels/saved");
    expect(compareHref(SAVED.slice(0, 1))).toBe("/hotels/saved");
    const five = ["b1", "b2", "b3", "b4", "b5"].map((end) =>
      savedFixture(hotelFixture(), `018f0000-0000-7000-8000-0000000000${end}`),
    );
    expect(compareHref(five)).toBe("/hotels/saved");
  });
});

describe("DiscoveryTabs", () => {
  it("offers the hotel pages, marks the one on screen and goes to the others", async () => {
    await show(clientMe(FULL));
    expect(await screen.findByRole("tab", { name: "Search" })).toBeSelected();
    for (const [name, href] of [
      ["Places", "/hotels/destinations"],
      ["Saved", "/hotels/saved"],
    ] as const) {
      await fireEvent.press(screen.getByRole("tab", { name }));
      expect(mockDismissTo).toHaveBeenLastCalledWith(href);
    }
  });

  it("marks Saved on the side by side, and goes back to the saved hotels from there", async () => {
    await show(clientMe(FULL), "compare");
    const saved = await screen.findByRole("tab", { name: "Saved" });
    expect(saved).toBeSelected();
    await fireEvent.press(saved);
    expect(mockDismissTo).toHaveBeenCalledWith("/hotels/saved");
  });

  it("stays where it is when the page on screen is pressed", async () => {
    await show(clientMe(FULL), "places");
    await fireEvent.press(await screen.findByRole("tab", { name: "Places" }));
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it("offers only the pages the plan holds", async () => {
    await show(clientMe(["hotel_discovery"]));
    await screen.findByTestId("discovery-tabs");
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.queryByRole("tab", { name: "Saved" })).toBeNull();
  });

  it("is on a phone too, where the saved hotels were hard to find", async () => {
    mockWindow.width = 390;
    await show(clientMe(FULL));
    expect(await screen.findByRole("tab", { name: "Saved" })).toBeOnTheScreen();
  });

  it("is for a demo too, who keeps hotels out of the few it sees", async () => {
    const me = clientMe(FULL);
    const reach = { ...me.entitlements, hotelReach: ["demo_hotels" as const] };
    await show({ ...me, principal: DEMO, entitlements: reach, isDemo: true });
    expect(await screen.findByRole("tab", { name: "Saved" })).toBeOnTheScreen();
  });

  it("is only for someone whose search is open", async () => {
    const me = clientMe(FULL);
    await expectNoTabs({ ...me, entitlements: { ...me.entitlements, hotelReach: [] } });
    await screen.unmount();
    await expectNoTabs({ ...me, principal: STAFF });
  });

  it("waits to know who is asking", async () => {
    await renderWithApi(<DiscoveryTabs current="search" />, pendingFetch);
    expect(screen.queryByTestId("discovery-tabs")).toBeNull();
  });
});
