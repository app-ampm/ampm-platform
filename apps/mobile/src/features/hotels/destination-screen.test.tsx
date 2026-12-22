import type { DestinationDetailView, EntitlementModule } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen } from "../../test/render";
import { DestinationScreen } from "./destination-screen";
import {
  clientMe,
  fail,
  fakeApi,
  offlineFetch,
  ok,
  pendingFetch,
  renderWithApi,
  UDAIPUR,
} from "./hotels.test-utils";

const mockRouter = {
  back: jest.fn(),
  canGoBack: () => true,
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

// The window decides the page: the picture over a sheet on a phone, the wide picture and cards from 768.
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

function placeApi(place: DestinationDetailView, modules: readonly EntitlementModule[] = []) {
  return fakeApi((method, url) => {
    if (url.pathname === "/me") return ok(clientMe(modules));
    return method === "GET" && url.pathname === `/hotels/destinations/${UDAIPUR.id}`
      ? ok(place)
      : undefined;
  });
}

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

  it("says where it is, what it is like and when to go, and plainly what nobody has written", async () => {
    await show(placeApi(PLACE).fetch);
    expect(await screen.findByRole("header", { name: "Udaipur" })).toBeOnTheScreen();
    expect(screen.getByText("Mewar, Rajasthan")).toBeOnTheScreen();
    expect(screen.getByText("Palaces on the water.")).toBeOnTheScreen();
    expect(screen.getByText("October to March, cool and dry.")).toBeOnTheScreen();
    expect(screen.getByText("Getting there")).toBeOnTheScreen();
    expect(screen.getAllByText(/AMPM has not written this yet/)).toHaveLength(1);
  });

  it("opens the search on this place, on a button that counts its hotels", async () => {
    await show(placeApi(PLACE).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Show 2 hotels" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels",
      params: { destinationId: UDAIPUR.id },
    });
  });

  it("shows no search for a place without a hotel yet", async () => {
    await show(placeApi({ ...PLACE, hotelCount: 0 }).fetch);
    expect(await screen.findByRole("button", { name: "No hotels here yet" })).toBeDisabled();
  });

  it("asks AMPM about the place, for an account that may (W5 slice 5c)", async () => {
    await show(placeApi(PLACE, ["hotel_discovery", "hotel_assistance"]).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Ask AMPM about this place" }));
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
    await show(fakeApi(() => undefined).fetch);
    expect(await screen.findByText("Subscribe to unlock hotel discovery")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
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
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.screenHeader.back }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("goes back from the arrow over a phone's picture, and from the link at a desk", async () => {
    await show(placeApi(PLACE).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Back to places" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await screen.unmount();
    mockWindow.width = 1440;
    await show(placeApi(PLACE).fetch);
    await screen.findByRole("header", { name: "Udaipur" });
    expect(screen.queryByRole("button", { name: "Back to places" })).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "All places" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(2);
  });
});
