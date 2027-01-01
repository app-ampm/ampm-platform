import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { BALLROOM, photoOf, REFERENCE, SUITE } from "./hotel-page.fixtures";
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

describe("HotelDetailScreen on a phone (AmHotel, CP-05)", () => {
  it("opens on the hotel's name as the page's heading, what it is and where", async () => {
    await show(detailApi(DETAIL).fetch);
    // The name (not the error state) proves the payload parsed as the detail's shape.
    expect(await screen.findByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(screen.getByText("5-star hotel in Udaipur, Rajasthan. 84 rooms.")).toBeOnTheScreen();
    expect(screen.queryByText(uiCopy.error.title)).toBeNull();
  });

  it("stands on a plain band, never a sample photograph, until AMPM has a photo", async () => {
    await show(detailApi(DETAIL).fetch);
    await screen.findByRole("header", { name: "The Lake Pavilion" });
    expect(screen.queryByTestId("photo-lake", { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText(/^Photo of/)).toBeNull();
    await screen.unmount();
    await show(detailApi(detailFixture({ gallery: [photoOf("1", "The lawn at dusk")] })).fetch);
    expect(await screen.findByLabelText("The lawn at dusk")).toBeOnTheScreen();
  });

  it("links to the page's parts, only for what the API sent", async () => {
    await show(detailApi(DETAIL).fetch);
    const links = within(await screen.findByTestId("hotel-jumps"));
    expect(links.getAllByRole("button").map((link) => link.props.testID)).toEqual([
      "hotel-jump-overview",
      "hotel-jump-practical",
    ]);
    await screen.unmount();
    const full = detailFixture({ venues: [BALLROOM], rooms: [SUITE], references: [REFERENCE] });
    await show(detailApi(full).fetch);
    const all = within(await screen.findByTestId("hotel-jumps"));
    for (const name of ["Overview", "Venues", "Rooms", "Getting there", "Past weddings"])
      expect(all.getByRole("button", { name })).toBeOnTheScreen();
    await fireEvent.press(all.getByRole("button", { name: "Rooms" }));
  });

  it("shows no amount anywhere for rates on request (AC-04), and says how to get them", async () => {
    await show(detailApi(DETAIL).fetch);
    expect(await screen.findByText(/shares its prices on request/)).toBeOnTheScreen();
    expect(screen.queryByText(/₹/)).toBeNull();
    expect(screen.queryByText(/These are ranges, not a quote/)).toBeNull();
  });

  it("answers whether everyone fits before anything else, with what the hotel holds", async () => {
    await show(detailApi(detailFixture({ venues: [BALLROOM], rooms: [SUITE] })).fetch);
    const fit = within(await screen.findByTestId("hotel-fit"));
    expect(fit.getByRole("header", { name: "Will you all fit?" })).toBeOnTheScreen();
    expect(fit.getByText("Seats up to 500 for dinner")).toBeOnTheScreen();
    expect(fit.getByText("About 72 can sleep here")).toBeOnTheScreen();
    // Whoever may not ask a hotel about dates reads nothing of them.
    expect(screen.queryByTestId("hotel-answer-dates")).toBeNull();
  });

  it("goes back from the arrow over the picture", async () => {
    await show(detailApi(DETAIL).fetch);
    await screen.findByRole("header", { name: "The Lake Pavilion" });
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.screenHeader.back }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("the hotel's links out (CP-05, D-248)", () => {
  const showMap = async (detail: ReturnType<typeof detailFixture>) => {
    await show(detailApi(detail).fetch);
    await screen.findByTestId("hotel-location");
  };

  it("opens its website, its place on a map and its Street View, each naming the hotel", async () => {
    await showMap(
      detailFixture({
        website: "https://lakepavilion.example",
        streetViewRef: "https://maps.app.goo.gl/SyntheticView1",
      }),
    );
    expect(screen.getByText("Lake Road, Udaipur")).toBeOnTheScreen();
    for (const words of ["Visit website", "Open map", "Open Street View"])
      expect(
        screen.getByRole("link", { name: `${words} for The Lake Pavilion` }),
      ).toBeOnTheScreen();
  });

  it("maps from the address alone, and never turns an unsafe address into a link", async () => {
    await showMap(detailFixture({ website: "javascript:alert(document.cookie)" }));
    expect(screen.getByRole("link", { name: "Open map for The Lake Pavilion" })).toBeOnTheScreen();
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
