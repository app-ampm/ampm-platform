import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { HotelCard, type HotelCardProps } from "./hotel-card";
import { HotelCardsLoading } from "./hotel-cards-loading";
import { HotelSmallTile } from "./hotel-small-tile";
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

const HIDDEN = { includeHiddenElements: true } as const;

/** The card speaks for what is drawn inside it, which a screen reader skips. */
const drawn = (text: string | RegExp) => screen.queryAllByText(text, HIDDEN)[0];
const show = (props: Partial<HotelCardProps> = {}) =>
  renderWithProviders(
    <HotelCard hotel={hotelFixture()} href="/hotels/1" onPress={() => {}} {...props} />,
  );

describe("a hotel's card in words (B11)", () => {
  it("says where and how big it is, what it costs and when that was checked", async () => {
    await show();
    for (const text of [
      "The Lake Pavilion",
      "Udaipur, Rajasthan",
      "900 guests, 84 rooms, 5-star",
      "₹18,000–24,000",
      "a night",
      "Checked 2 Nov",
    ])
      expect(drawn(text)).toBeDefined();
  });

  it("calls an old rate old and keeps its amounts on screen", async () => {
    const summary = summaryFixture({
      ratesFreshness: "stale",
      ratesAsOf: "2026-06-14T06:30:00.000Z",
    });
    await show({ hotel: hotelFixture({ summary }) });
    expect(drawn("Old rate, 14 Jun")).toBeDefined();
    expect(drawn("₹18,000–24,000")).toBeDefined();
  });

  it("shows no amount for rates on request (AC-04), and no size the hotel has not given", async () => {
    await show({ hotel: hotelFixture({ summary: ON_REQUEST }), guests: 300 });
    expect(drawn("Rates on request")).toBeDefined();
    expect(drawn("84 rooms, 5-star")).toBeDefined();
    expect(drawn(/₹|Checked|Too small/)).toBeUndefined();
  });

  it("says in words when the hotel is too small for the guests who are coming", async () => {
    await show({ guests: 1000 });
    expect(drawn("Too small for 1,000")).toBeDefined();
  });

  it("shows the hotel's cover when it has one, else a plain panel with its name", async () => {
    await show();
    expect(screen.getByTestId("photo-panel", HIDDEN)).toHaveTextContent("The Lake Pavilion");
    await screen.unmount();
    // The cover is a signed link the API minted, so it resolves against the API's address.
    const withCover = hotelFixture({ coverUrl: COVER_URL });
    await renderWithApi(
      <HotelCard hotel={withCover} href="/hotels/1" onPress={() => {}} />,
      pendingFetch,
    );
    expect(screen.getByLabelText("Photo of The Lake Pavilion", HIDDEN)).toBeTruthy();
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
        name: "The Lake Pavilion in Udaipur, Rajasthan. 900 guests, 84 rooms, 5-star. ₹18,000 to ₹24,000 a night. Checked 2 Nov",
      }),
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("speaks 'on request' in the price's place", async () => {
    const hotel = hotelFixture({ summary: ON_REQUEST });
    await renderWithProviders(<HotelCard hotel={hotel} href="/hotels/1" onPress={() => {}} />);
    expect(
      screen.getByRole("link", {
        name: "The Lake Pavilion in Udaipur, Rajasthan. 84 rooms, 5-star. Rates on request",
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

describe("HotelSmallTile, a phone's other hotels", () => {
  it("opens the hotel and speaks what the card does, with a shorter amount to look at", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <HotelSmallTile
        hotel={hotelFixture()}
        guests={1000}
        href="/hotels/1"
        onPress={onPress}
        action={<Text>Heart</Text>}
      />,
    );
    expect(drawn("₹18–24K a night")).toBeDefined();
    expect(drawn("Too small for 1,000")).toBeDefined();
    const tile = screen.getByRole("link", {
      name: "The Lake Pavilion in Udaipur, Rajasthan. 900 guests, 84 rooms, 5-star. Too small for 1,000. ₹18,000 to ₹24,000 a night. Checked 2 Nov",
    });
    expect(within(tile).queryByText("Heart")).toBeNull();
    await fireEvent.press(tile);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows no amount for rates on request (AC-04)", async () => {
    await renderWithProviders(
      <HotelSmallTile
        hotel={hotelFixture({ summary: ON_REQUEST })}
        guests={null}
        href="/hotels/1"
        onPress={() => {}}
      />,
    );
    expect(drawn("Rates on request")).toBeDefined();
    expect(drawn(/₹|Checked/)).toBeUndefined();
  });
});

describe("HotelCardsLoading", () => {
  it.each([
    [390, "cards", [1, 1, 1, 1]],
    [390, "tiles", [2, 2]],
    [768, "cards", [2, 2]],
    [1440, "cards", [4]],
  ] as const)("lays its shapes at %i as the %s will be", async (width, look, rows) => {
    mockWindow.width = width;
    await renderWithProviders(<HotelCardsLoading testID="loading" look={look} />);
    expect(
      screen
        .getByTestId("loading")
        .children.map((row) => (typeof row === "string" ? 0 : row.children.length)),
    ).toEqual(rows);
  });
});
