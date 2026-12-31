import type { HotelCompareItem } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { CompareScreen } from "./compare-screen";
import { ratesOf, ROOM_RATE } from "./hotel-page.fixtures";
import { FORT, HAVELI, PAVILION, SUBSCRIBER, WEDDING } from "./hotels-screen.fixtures";
import {
  clientMe,
  COVER_URL,
  fail,
  fakeApi,
  hotelFixture,
  offlineFetch,
  ok,
  pageOf,
  renderWithApi,
  savedFixture,
  summaryFixture,
  type ApiReply,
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

const LAKE: HotelCompareItem = { ...PAVILION, rates: ratesOf("verified", [ROOM_RATE]) };
const AMBER: HotelCompareItem = {
  ...HAVELI,
  totalRooms: 52,
  summary: summaryFixture({ capacity: { min: 100, max: 420 } }),
  rates: { status: "on_request", asOf: null, items: [] },
};
const FORT_ITEM: HotelCompareItem = { ...FORT, rates: AMBER.rates };
const IDS = [LAKE.id, AMBER.id];
const ASKER = clientMe([...SUBSCRIBER, "hotel_assistance"]);

/** The side by side of these hotels, and what else the page reads, each replaceable by path. */
function compareApi(
  items: readonly HotelCompareItem[],
  answers: Readonly<Record<string, ApiReply>> = {},
) {
  return fakeApi((method, url) => {
    if (method !== "GET") return undefined;
    const known = answers[url.pathname];
    if (known) return known;
    if (url.pathname === "/hotels/compare") return ok({ items });
    return url.pathname === "/hotels/saved" ? ok(pageOf([])) : undefined;
  });
}

const show = (ids: readonly string[], fetchImpl: typeof fetch) =>
  renderWithApi(<CompareScreen ids={ids} />, fetchImpl);

beforeEach(() => {
  mockWindow.width = 390;
  jest.clearAllMocks();
});

describe.each([
  ["a phone", 390],
  ["a desk", 1440],
])("CompareScreen on %s (CP-06)", (_, width) => {
  beforeEach(() => {
    mockWindow.width = width;
  });

  it("answers each line for each hotel, every cell naming its hotel and its line", async () => {
    await show(IDS, compareApi([LAKE, AMBER]).fetch);
    expect(
      await screen.findByLabelText("The Lake Pavilion, Room, a night: ₹18,000 to ₹24,000 a night"),
    ).toBeOnTheScreen();
    // On request shows no amount, only the words (AC-04).
    expect(screen.getByLabelText("Amber Haveli, Room, a night: On request")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("The Lake Pavilion, Largest venue holds: 900, the best of these"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Amber Haveli, Largest venue holds: 420")).toBeOnTheScreen();
    expect(screen.getByLabelText("Amber Haveli, Place: Jaipur, Rajasthan")).toBeOnTheScreen();
    expect(screen.getByTestId("compare-card")).toBeOnTheScreen();
  });

  it("leaves out the lines on which the hotels agree, when asked", async () => {
    const same = { ...AMBER, totalRooms: LAKE.totalRooms };
    await show(IDS, compareApi([LAKE, same]).fetch);
    expect(await screen.findByLabelText("Amber Haveli, Rooms: 84")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("switch", { name: "Only show differences" }));
    expect(screen.queryByLabelText("Amber Haveli, Rooms: 84")).toBeNull();
    expect(screen.getByLabelText("Amber Haveli, Largest venue holds: 420")).toBeOnTheScreen();
  });

  it("never lets an old rate win, and says that it is old (AC-04)", async () => {
    const june = "2026-06-14T06:30:00.000Z";
    const low = { ...ROOM_RATE, amount: { minor: 100, currency: "INR" as const }, amountMax: null };
    const stale = { ...AMBER, rates: ratesOf("stale", [low], june) };
    await show(IDS, compareApi([LAKE, stale]).fetch);
    expect(
      await screen.findByLabelText("Amber Haveli, Room, a night: ₹1 a night, an old rate"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Amber Haveli: Old rates, 14 Jun/)).toBeOnTheScreen();
  });

  it("asks only about the hotels nobody has asked yet, and says which were", async () => {
    const asked = { ...ENQUIRY, hotelId: LAKE.id };
    const answers = { "/me": ok(ASKER), "/consultancy/enquiries": ok(pageOf([asked])) };
    await show([...IDS, FORT.id], compareApi([LAKE, AMBER, FORT_ITEM], answers).fetch);
    await fireEvent.press(await screen.findByRole("link", { name: "Ask about the other two" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/requests/new",
      params: { hotelIds: `${AMBER.id},${FORT.id}` },
    });
  });

  it("shows the client's own notes, and opens one to edit", async () => {
    const entry = {
      ...savedFixture(PAVILION, "018f0000-0000-7000-8000-0000000000a1"),
      note: "Nani loves the lake view.",
    };
    await show(IDS, compareApi([LAKE, AMBER], { "/hotels/saved": ok(pageOf([entry])) }).fetch);
    expect(await screen.findByText("Nani loves the lake view.")).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", { name: "Edit, your note on The Lake Pavilion" }),
    );
    expect(await screen.findByLabelText("Your note")).toHaveDisplayValue(
      "Nani loves the lake view.",
    );
  });

  it("asks about all of them at once (W5 slice 5c)", async () => {
    await show(IDS, compareApi([LAKE, AMBER], { "/me": ok(ASKER) }).fetch);
    await fireEvent.press(await screen.findByRole("link", { name: "Ask about both" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/requests/new",
      params: { hotelIds: `${LAKE.id},${AMBER.id}` },
    });
  });

  it("offers no question to an account that may not ask", async () => {
    await show(IDS, compareApi([LAKE, AMBER], { "/me": ok(clientMe(SUBSCRIBER)) }).fetch);
    await screen.findByTestId("compare-card");
    expect(screen.queryByTestId("compare-request")).toBeNull();
    expect(screen.queryByTestId(`compare-action-${LAKE.id}`)).toBeNull();
  });

  it("borrows the pictures from the saved hotels, which the side by side does not carry", async () => {
    const entry = savedFixture(
      hotelFixture({ coverUrl: COVER_URL }),
      "018f0000-0000-7000-8000-0000000000a1",
    );
    await show(IDS, compareApi([LAKE, AMBER], { "/hotels/saved": ok(pageOf([entry])) }).fetch);
    expect(await screen.findByLabelText("Photo of The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Photo of Amber Haveli")).toBeNull();
    expect(screen.getAllByTestId("photo-panel", { includeHiddenElements: true })).toHaveLength(1);
  });
});

describe("CompareScreen's title and arrangement", () => {
  it("says who it is for, once the client has told AMPM", async () => {
    const answers = {
      "/me": ok(ASKER),
      "/consultancy/enquiries": ok(pageOf([ENQUIRY])),
      "/crm/portal/wedding": ok(WEDDING),
    };
    await show(IDS, compareApi([LAKE, AMBER], answers).fetch);
    expect(screen.getByRole("header", { name: "Side by side" })).toBeOnTheScreen();
    expect(await screen.findByText("For 300 guests, 12 to 14 February")).toBeOnTheScreen();
  });

  it("heads each column with the hotel's name at a desk, so a screen reader can jump to it", async () => {
    mockWindow.width = 1440;
    await show(IDS, compareApi([LAKE, AMBER]).fetch);
    const card = within(await screen.findByTestId("compare-card"));
    expect(card.getByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(card.getByRole("header", { name: "Amber Haveli" })).toBeOnTheScreen();
    expect(screen.queryByTestId("compare-phone")).toBeNull();
  });

  it("gives each hotel its own next step at a desk, from the latest enquiry to it", async () => {
    mockWindow.width = 1440;
    const enquiry = { ...ENQUIRY, hotelId: LAKE.id };
    const answers = { "/me": ok(ASKER), "/consultancy/enquiries": ok(pageOf([enquiry])) };
    await show(IDS, compareApi([LAKE, AMBER], answers).fetch);
    expect(
      await screen.findByRole("link", { name: "See the proposal, The Lake Pavilion" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("link", { name: "Ask about these dates, Amber Haveli" }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Choose hotels" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/hotels/saved");
  });

  it("says on a phone what tells the hotels apart, and which was asked", async () => {
    const enquiry = { ...ENQUIRY, hotelId: LAKE.id };
    const answers = { "/me": ok(ASKER), "/consultancy/enquiries": ok(pageOf([enquiry])) };
    await show(IDS, compareApi([LAKE, AMBER], answers).fetch);
    const short = within(await screen.findByTestId("compare-in-short"));
    expect(short.getByText(/^Amber Haveli\. .*Its rates are on request\.$/)).toBeOnTheScreen();
    expect(await screen.findByText("You have asked The Lake Pavilion.")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Ask about the other one" })).toBeOnTheScreen();
  });

  it("goes back in words over the title", async () => {
    await show(IDS, compareApi([LAKE, AMBER]).fetch);
    expect(await screen.findByTestId("compare-phone")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Saved hotels" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("CompareScreen with nothing to set side by side", () => {
  it.each([[[LAKE.id]], [["a", "b", "c", "d", "e"]]])(
    "asks for two to four hotels when it is given %j, never loading forever",
    async (ids) => {
      const api = compareApi([]);
      await show(ids, api.fetch);
      expect(await screen.findByText("Pick two to four hotels")).toBeOnTheScreen();
      expect(screen.queryByTestId("compare-loading")).toBeNull();
      expect(api.calls.some((call) => call.startsWith("GET /hotels/compare"))).toBe(false);
      await fireEvent.press(screen.getByRole("link", { name: "Choose from your saved hotels" }));
      expect(mockRouter.dismissTo).toHaveBeenCalledWith("/hotels/saved");
    },
  );

  it("says so when the hotels are no longer all saved", async () => {
    await show(IDS, compareApi([LAKE]).fetch);
    expect(await screen.findByText("These hotels are no longer all saved")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Choose from your saved hotels" })).toBeOnTheScreen();
  });

  it("asks a signed-out client to sign in, offers a retry, and says when it is offline", async () => {
    await show(IDS, fakeApi(() => fail("unauthenticated", 401)).fetch);
    expect(await screen.findByText("Sign in to browse hotels")).toBeOnTheScreen();
    await screen.unmount();
    await show(IDS, fakeApi(() => fail("internal", 500)).fetch);
    expect(await screen.findByRole("button", { name: uiCopy.retry })).toBeOnTheScreen();
    await screen.unmount();
    await show(IDS, offlineFetch);
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });
});
