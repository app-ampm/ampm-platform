import type { SavedHotelView } from "@ampm/core";

import { fireEvent, screen } from "../../test/render";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { HAVELI, PAVILION, SUBSCRIBER } from "./hotels-screen.fixtures";
import {
  clientMe,
  fakeApi,
  HOTEL_ID,
  ok,
  pageOf,
  renderWithApi,
  savedFixture,
} from "./hotels.test-utils";
import { SavedHotelsBar } from "./saved-hotels-bar";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof PortalTestRouter>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: () => undefined,
    dismissTo: () => undefined,
    back: () => undefined,
  }),
);

const ENTRY = savedFixture(PAVILION, "018f0000-0000-7000-8000-0000000000a1");
const SECOND = savedFixture(HAVELI, "018f0000-0000-7000-8000-0000000000a2");

function show(saved: readonly SavedHotelView[], canAsk = true) {
  const me = clientMe(canAsk ? [...SUBSCRIBER, "hotel_assistance"] : SUBSCRIBER);
  const api = fakeApi((_method, url) => {
    if (url.pathname === "/me") return ok(me);
    return url.pathname === "/hotels/saved" ? ok(pageOf(saved)) : undefined;
  });
  return renderWithApi(<SavedHotelsBar />, api.fetch);
}

beforeEach(() => mockPush.mockClear());

describe("SavedHotelsBar (AHotels)", () => {
  it("names what the client kept, and asks about it or sets it side by side", async () => {
    await show([ENTRY, SECOND]);
    expect(await screen.findByText(/The Lake Pavilion, Amber Haveli$/)).toBeOnTheScreen();
    expect(screen.getByText("2 hotels saved.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("saved-bar-compare"));
    const ids = `${HOTEL_ID},${HAVELI.id}`;
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/hotels/compare", params: { ids } });
    await fireEvent.press(await screen.findByRole("link", { name: "Ask about your dates" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/portal/requests/new",
      params: { hotelIds: ids },
    });
  });

  it("compares nothing with one saved, and asks nothing for an account that may not", async () => {
    await show([ENTRY], false);
    expect(await screen.findByText("1 hotel saved.")).toBeOnTheScreen();
    expect(screen.queryByTestId("saved-bar-compare")).toBeNull();
    expect(screen.queryByTestId("saved-bar-ask")).toBeNull();
  });

  it("is not there while nothing is saved", async () => {
    await show([]);
    expect(screen.queryByTestId("saved-hotels-bar")).toBeNull();
  });
});
