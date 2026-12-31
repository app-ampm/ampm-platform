import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { HotelCard } from "./hotel-card";
import { HotelCardBody } from "./hotel-card-body";
import { HotelCardsLoading } from "./hotel-cards-loading";
import {
  COVER_URL,
  hotelFixture,
  pendingFetch,
  renderWithApi,
  summaryFixture,
} from "./hotels.test-utils";

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const ON_REQUEST = summaryFixture({
  ratesFreshness: "on_request",
  ratesAsOf: null,
  priceRange: null,
  capacity: null,
});

beforeEach(() => {
  mockWindow.width = 390;
  jest.useFakeTimers({ now: new Date("2026-12-21T06:30:00.000Z"), doNotFake: ["nextTick"] });
});
afterEach(() => jest.useRealTimers());

/** The panel only repeats the name beside it, so a screen reader skips it. */
const HIDDEN = { includeHiddenElements: true } as const;

describe("HotelCardBody: a hotel's picture and words (B11)", () => {
  it("says where and how big it is, what it costs, how many it holds and when that was checked", async () => {
    await renderWithProviders(<HotelCardBody hotel={hotelFixture()} guests={null} />);
    expect(screen.getByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.getByText("Udaipur, 5-star, 84 rooms")).toBeOnTheScreen();
    expect(screen.getByText("₹18,000–24,000")).toBeOnTheScreen();
    expect(screen.getByText("a night")).toBeOnTheScreen();
    expect(screen.getByText("Holds 900")).toBeOnTheScreen();
    expect(screen.getByText("Checked 2 Nov")).toBeOnTheScreen();
  });

  it("calls an old rate old and keeps its amounts on screen", async () => {
    const summary = summaryFixture({
      ratesFreshness: "stale",
      ratesAsOf: "2026-06-14T06:30:00.000Z",
    });
    await renderWithProviders(<HotelCardBody hotel={hotelFixture({ summary })} guests={null} />);
    expect(screen.getByText("Old rate, 14 Jun")).toBeOnTheScreen();
    expect(screen.getByText("₹18,000–24,000")).toBeOnTheScreen();
  });

  it("shows no amount for rates on request (AC-04), and no size the hotel has not given", async () => {
    const hotel = hotelFixture({ summary: ON_REQUEST });
    await renderWithProviders(<HotelCardBody hotel={hotel} guests={300} />);
    expect(screen.getByText("Rates on request")).toBeOnTheScreen();
    expect(screen.queryByText(/₹/)).toBeNull();
    expect(screen.queryByText(/Holds|Checked/)).toBeNull();
  });

  it("says in words when the hotel is too small for the guests who are coming", async () => {
    await renderWithProviders(<HotelCardBody hotel={hotelFixture()} guests={1000} />);
    expect(screen.getByText("Holds 900, too small for 1,000")).toBeOnTheScreen();
  });

  it("shows the hotel's cover when it has one, else a plain panel with its name", async () => {
    await renderWithProviders(<HotelCardBody hotel={hotelFixture()} guests={null} />);
    expect(screen.getByTestId("photo-panel", HIDDEN)).toHaveTextContent("The Lake Pavilion");
    await screen.unmount();
    // The cover is a signed link the API minted, so it resolves against the API's address.
    const withCover = hotelFixture({ coverUrl: COVER_URL });
    await renderWithApi(<HotelCardBody hotel={withCover} guests={null} />, pendingFetch);
    expect(screen.getByLabelText("Photo of The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByTestId("photo-panel", HIDDEN)).toBeNull();
  });
});

describe("HotelCard", () => {
  it("is one button that opens the hotel and speaks what it shows (WCAG 1.3.1)", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <HotelCard hotel={hotelFixture()} guests={300} href="/hotels/1" onPress={onPress} />,
    );
    await fireEvent.press(
      screen.getByRole("link", {
        name: "The Lake Pavilion in Udaipur, Rajasthan. ₹18,000 to ₹24,000 a night. Checked 2 Nov. Holds 900",
      }),
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("speaks 'on request' in the price's place", async () => {
    const hotel = hotelFixture({ summary: ON_REQUEST });
    await renderWithProviders(<HotelCard hotel={hotel} href="/hotels/1" onPress={() => {}} />);
    expect(
      screen.getByRole("link", {
        name: "The Lake Pavilion in Udaipur, Rajasthan. Rates on request",
      }),
    ).toBeOnTheScreen();
  });

  it("keeps the heart beside the button, never inside it, so each is reached on its own", async () => {
    await renderWithProviders(
      <HotelCard
        hotel={hotelFixture()}
        href="/hotels/1"
        onPress={() => {}}
        action={<Text>Heart</Text>}
      />,
    );
    const card = screen.getByRole("link", { name: /The Lake Pavilion/ });
    expect(within(card).queryByText("Heart")).toBeNull();
    expect(screen.getByText("Heart")).toBeOnTheScreen();
  });
});

describe("HotelCardsLoading", () => {
  it.each([
    [390, [1, 1, 1, 1]],
    [1440, [2, 2]],
  ])("lays its shapes at %i as the cards will be", async (width, rows) => {
    mockWindow.width = width;
    await renderWithProviders(<HotelCardsLoading testID="loading" />);
    expect(
      screen
        .getByTestId("loading")
        .children.map((row) => (typeof row === "string" ? 0 : row.children.length)),
    ).toEqual(rows);
  });
});
