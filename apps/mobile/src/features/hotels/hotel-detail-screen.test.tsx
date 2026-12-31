import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { photoOf } from "./hotel-page.fixtures";
import {
  detailFixture,
  fail,
  fakeApi,
  HOTEL_ID,
  offlineFetch,
  ok,
  pendingFetch,
  renderWithApi,
} from "./hotels.test-utils";

const mockRouter = {
  back: jest.fn(),
  canGoBack: () => true,
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

// The exact shape `GET /hotels/:id` returns: the client card plus the detail's rates, gallery and
// references. The hook must parse this with `hotelDetailView`; the strict card schema `hotelView`
// rejects these three keys and throws (the bug this test guards, see use-hotel.ts).
const DETAIL = detailFixture();

/** Serves this hotel and refuses everything else, as for an account that may only look. */
const detailApi = (detail: unknown) =>
  fakeApi((method, url) =>
    method === "GET" && url.pathname === `/hotels/${HOTEL_ID}` ? ok(detail) : undefined,
  );
const show = (fetchImpl: typeof fetch) =>
  renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, fetchImpl);

beforeEach(() => {
  mockWindow.width = 390;
  jest.clearAllMocks();
});

describe("HotelDetailScreen on a phone (App-Hotel, CP-05)", () => {
  it("opens on the hotel's name as the page's heading, where it is and its stars", async () => {
    await show(detailApi(DETAIL).fetch);
    // The name (not the error state) proves the payload parsed as the detail's shape.
    expect(await screen.findByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(screen.getByText("Udaipur, Rajasthan, 5-star")).toBeOnTheScreen();
    expect(screen.queryByText(uiCopy.error.title)).toBeNull();
  });

  it("stands on a plain panel, never a sample photograph, until AMPM has a photo", async () => {
    await show(detailApi(DETAIL).fetch);
    expect(
      await screen.findByTestId("photo-panel", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    await screen.unmount();
    await show(detailApi(detailFixture({ gallery: [photoOf("1", "The lawn at dusk")] })).fetch);
    expect(await screen.findByLabelText("The lawn at dusk")).toBeOnTheScreen();
    expect(screen.queryByTestId("photo-panel", { includeHiddenElements: true })).toBeNull();
  });

  it("offers tabs only for what the API sent, opening on what it costs", async () => {
    await show(detailApi(DETAIL).fetch);
    expect(await screen.findByRole("tab", { name: "Costs" })).toBeSelected();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.queryByRole("tab", { name: "Photos" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Weddings" })).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "About" }));
    expect(screen.getByText(DETAIL.description ?? "")).toBeOnTheScreen();
  });

  it("drops the tabs when the costs are all there is", async () => {
    await show(detailApi(detailFixture({ description: null, address: null })).fetch);
    await screen.findByRole("header", { name: "The Lake Pavilion" });
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByTestId("hotel-costs")).toBeOnTheScreen();
  });

  it("shows no amount anywhere for rates on request (AC-04), and says how to get them", async () => {
    await show(detailApi(DETAIL).fetch);
    expect(await screen.findByText(/shares its prices on request/)).toBeOnTheScreen();
    // Again in the bar that stays in reach.
    const price = screen.getByText("Rates on request");
    // On two lines, so "Ask about my dates" beside it is read whole on a narrow phone.
    expect(String(price.props.className)).toContain("max-w-24");
    expect(screen.queryByText(/₹/)).toBeNull();
    expect(screen.queryByText(/These are ranges, not a quote/)).toBeNull();
  });

  it("answers whether everyone fits before anything else, with what the hotel holds", async () => {
    await show(detailApi(DETAIL).fetch);
    const fit = within(await screen.findByTestId("hotel-fit"));
    expect(fit.getByText("Holds 900 guests. 84 rooms on site.")).toBeOnTheScreen();
  });

  it("goes back from the arrow over the picture", async () => {
    await show(detailApi(DETAIL).fetch);
    await screen.findByRole("header", { name: "The Lake Pavilion" });
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.screenHeader.back }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("the hotel's links out (CP-05, D-248)", () => {
  async function openMap(detail: ReturnType<typeof detailFixture>) {
    await show(detailApi(detail).fetch);
    await fireEvent.press(await screen.findByRole("tab", { name: "Map" }));
  }

  it("opens its website, its place on a map and its Street View, each naming the hotel", async () => {
    await openMap(
      detailFixture({
        website: "https://lakepavilion.example",
        streetViewRef: "https://maps.app.goo.gl/SyntheticView1",
      }),
    );
    expect(screen.getByText("Lake Road, Udaipur")).toBeOnTheScreen();
    for (const words of ["Visit website", "Open in maps", "Open Street View"])
      expect(
        screen.getByRole("link", { name: `${words} for The Lake Pavilion` }),
      ).toBeOnTheScreen();
  });

  it("maps from the address alone, and never turns an unsafe address into a link", async () => {
    await openMap(detailFixture({ website: "javascript:alert(document.cookie)" }));
    expect(
      screen.getByRole("link", { name: "Open in maps for The Lake Pavilion" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /website/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Street View/ })).toBeNull();
  });
});

describe.each([
  ["a phone", 390, "button"],
  ["a desk", 1440, "link"],
] as const)("HotelDetailScreen in every other state, on %s", (_, width, back) => {
  beforeEach(() => {
    mockWindow.width = width;
  });

  it("shows the page's shape while the hotel loads, with the way back live", async () => {
    await show(pendingFetch);
    expect(screen.getByTestId("hotel-detail-loading")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole(back, { name: "Back" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("says a hotel out of reach is not there, and keeps the way back", async () => {
    await show(fakeApi(() => fail("not_found", 404)).fetch);
    expect(await screen.findByText("Hotel not found")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole(back, { name: "Back" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("asks a signed-out client to sign in", async () => {
    await show(fakeApi(() => fail("unauthenticated", 401)).fetch);
    expect(await screen.findByText("Sign in to view this hotel")).toBeOnTheScreen();
  });

  it("offers to try again when the API fails, and says when it is offline", async () => {
    await show(fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await show(offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});
