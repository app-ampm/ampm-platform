import type { DestinationDetailView, EntitlementModule } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen } from "../../test/render";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { DestinationScreen } from "./destination-screen";
import {
  clientMe,
  fail,
  fakeApi,
  hotelFixture,
  offlineFetch,
  ok,
  pageOf,
  pendingFetch,
  renderWithApi,
  UDAIPUR,
} from "./hotels.test-utils";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
};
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

const PLACE: DestinationDetailView = {
  ...UDAIPUR,
  region: "Mewar",
  description: "Palaces on the water.",
  bestSeason: "October to March, cool and dry.",
  gettingThere: null,
  hotelCount: 2,
};

/** More of its hotels than the page has rows for. */
const HOTELS = Array.from({ length: 6 }, (_, index) =>
  hotelFixture({
    id: `018f0000-0000-7000-8000-0000000000c${index}`,
    name: `Synthetic Palace ${index + 1}`,
  }),
);

function placeApi(place: DestinationDetailView, modules: readonly EntitlementModule[] = []) {
  return fakeApi((method, url) => {
    if (url.pathname === "/me") return ok(clientMe(modules));
    if (url.pathname === "/hotels") return ok(pageOf(HOTELS));
    return method === "GET" && url.pathname === `/hotels/destinations/${UDAIPUR.id}`
      ? ok(place)
      : undefined;
  });
}

/** An old or mistyped address: the server answers 404, as it does to a client without a plan. */
const missingPlace = (modules: readonly EntitlementModule[]) =>
  fakeApi((_method, url) => (url.pathname === "/me" ? ok(clientMe(modules)) : undefined)).fetch;

const show = (fetchImpl: typeof fetch) =>
  renderWithApi(<DestinationScreen destinationId={UDAIPUR.id} />, fetchImpl);

beforeEach(() => {
  mockWindow.width = 390;
  jest.clearAllMocks();
});

describe.each([
  ["a phone", 390],
  ["a desk", 1440],
])("DestinationScreen on %s (CP-03)", (_, width) => {
  beforeEach(() => {
    mockWindow.width = width;
  });

  it("says what it is like and when to go, and plainly what nobody has written", async () => {
    await show(placeApi(PLACE).fetch);
    expect(await screen.findByRole("header", { name: "Udaipur" })).toBeOnTheScreen();
    expect(screen.getByText("Palaces on the water.")).toBeOnTheScreen();
    expect(screen.getByText("October to March, cool and dry.")).toBeOnTheScreen();
    expect(screen.getByText("Getting there")).toBeOnTheScreen();
    expect(screen.getAllByText(/AMPM has not written this yet/)).toHaveLength(1);
    await screen.unmount();
    await show(placeApi({ ...PLACE, description: null }).fetch);
    expect(await screen.findByText("Mewar, Rajasthan")).toBeOnTheScreen();
  });

  it("shows its first four hotels, each opening its page, and the search for all of them", async () => {
    const api = placeApi({ ...PLACE, hotelCount: 6 });
    await show(api.fetch);
    const first = await screen.findByRole("link", { name: /^Synthetic Palace 1\. 900 guests/ });
    expect(screen.getAllByRole("link", { name: /^Synthetic Palace/ })).toHaveLength(4);
    expect(api.calls.some((call) => call.includes(`destinationId=${UDAIPUR.id}`))).toBe(true);
    await fireEvent.press(first);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels/[id]",
      params: { id: HOTELS[0]?.id },
    });
    await fireEvent.press(screen.getByRole("link", { name: "See all 6 in Udaipur" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(`/hotels?destinationId=${UDAIPUR.id}`);
  });

  it("shows no search for a place without a hotel yet", async () => {
    await show(placeApi({ ...PLACE, hotelCount: 0 }).fetch);
    expect(await screen.findByText("No hotels here yet.")).toBeOnTheScreen();
    expect(screen.queryByTestId("destination-show-hotels")).toBeNull();
  });

  it("asks AMPM about the place, for an account that may (W5 slice 5c)", async () => {
    await show(placeApi(PLACE, ["hotel_discovery", "hotel_assistance"]).fetch);
    await fireEvent.press(await screen.findByRole("link", { name: "Ask AMPM" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/requests/new",
      params: { destinationId: UDAIPUR.id },
    });
  });

  it("offers no enquiry to an account that may not ask", async () => {
    await show(placeApi(PLACE, ["hotel_discovery"]).fetch);
    await screen.findByRole("header", { name: "Udaipur" });
    expect(screen.queryByTestId("destination-help-choose")).toBeNull();
  });

  it("asks a signed-out client to sign in", async () => {
    await show(fakeApi(() => fail("unauthenticated", 401)).fetch);
    expect(await screen.findByText("Sign in to browse hotels")).toBeOnTheScreen();
  });

  it("explains a place out of reach instead of offering a retry (denial equals absence)", async () => {
    await show(missingPlace([]));
    expect(await screen.findByText("A plan opens the hotels")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
  });

  it("says that a place is not there to a client whose plan opens the hotels", async () => {
    await show(missingPlace(["hotel_discovery"]));
    expect(await screen.findByText("This place isn’t here")).toBeOnTheScreen();
    expect(screen.queryByText("A plan opens the hotels")).toBeNull();
  });

  it("offers to try again when the API fails, and says when it is offline", async () => {
    await show(fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await show(offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});

describe("DestinationScreen on the way in and out", () => {
  it("keeps the name the card passed and the way back while the place loads", async () => {
    await renderWithApi(
      <DestinationScreen destinationId={UDAIPUR.id} destinationName="Udaipur" />,
      pendingFetch,
    );
    expect(screen.getByRole("header", { name: "Udaipur" })).toBeOnTheScreen();
    expect(screen.getByTestId("destination-loading")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "All places" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it.each([390, 1440])("goes back in words over the title at %i", async (width) => {
    mockWindow.width = width;
    await show(placeApi(PLACE).fetch);
    await screen.findByRole("header", { name: "Udaipur" });
    await fireEvent.press(screen.getByRole("link", { name: "All places" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
