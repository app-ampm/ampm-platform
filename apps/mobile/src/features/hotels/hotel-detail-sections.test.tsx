import type { HotelDetailView } from "@ampm/core";

import { fireEvent, screen, within } from "../../test/render";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { BALLROOM, ratesOf, REFERENCE, SUITE, TERRACE } from "./hotel-page.fixtures";
import { detailFixture, fakeApi, HOTEL_ID, NO_FOOD, ok, renderWithApi } from "./hotels.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() }),
}));

/** The hotel on a phone, for a client AMPM knows nothing more about. */
async function show(overrides: Partial<HotelDetailView>): Promise<void> {
  const api = fakeApi((method, url) =>
    method === "GET" && url.pathname === `/hotels/${HOTEL_ID}`
      ? ok(detailFixture(overrides))
      : undefined,
  );
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByRole("header", { name: "The Lake Pavilion" });
}

const openTab = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-21T06:30:00.000Z"), advanceTimers: true });
});
afterEach(() => jest.useRealTimers());

describe("what a hotel costs (Costs)", () => {
  it("leads with the price it is known by, then every rate as a range with what it is for", async () => {
    await show({ rates: ratesOf("verified") });
    const costs = within(screen.getByTestId("hotel-costs"));
    expect(costs.getByText("Checked 2 Nov")).toBeOnTheScreen();
    expect(costs.getByText("₹18–24K")).toBeOnTheScreen();
    expect(costs.getByText("a room, a night")).toBeOnTheScreen();
    expect(costs.getByText("Room, a night")).toBeOnTheScreen();
    expect(costs.getByText("₹18,000–24,000")).toBeOnTheScreen();
    expect(costs.getByText("Breakfast for two")).toBeOnTheScreen();
    expect(costs.getByText("Veg plate")).toBeOnTheScreen();
    expect(costs.getByText("₹3,200–3,800")).toBeOnTheScreen();
    expect(costs.getByText("18%")).toBeOnTheScreen();
  });

  it("says plainly that a range is not a quote", async () => {
    await show({ rates: ratesOf("verified") });
    expect(
      screen.getByText(
        "These are ranges, not a quote. The hotel team confirms prices for your dates.",
      ),
    ).toBeOnTheScreen();
  });

  it("calls an old rate old and still shows its amounts", async () => {
    await show({ rates: ratesOf("stale", undefined, "2026-06-14T06:30:00.000Z") });
    const costs = within(screen.getByTestId("hotel-costs"));
    expect(costs.getByText("Old rate, 14 Jun")).toBeOnTheScreen();
    expect(costs.getByText("₹18,000–24,000")).toBeOnTheScreen();
  });
});

describe("a hotel's venues", () => {
  it("measures each against the largest, in words as well as a bar", async () => {
    await show({ venues: [BALLROOM, TERRACE] });
    const terrace = within(screen.getByTestId(`hotel-venue-${TERRACE.id}`));
    expect(terrace.getByText("180")).toBeOnTheScreen();
    expect(terrace.getByText("Terrace, outdoor")).toBeOnTheScreen();
    expect(terrace.getByLabelText("The Lake Terrace")).toHaveAccessibilityValue({
      text: "Holds 180",
    });
  });

  it("lists everything the hotel said about each in the venues' own tab", async () => {
    await show({ venues: [BALLROOM, { ...TERRACE, capacityReception: null }] });
    expect(screen.queryByText("A pillarless hall overlooking the lake.")).toBeNull();
    await openTab("Venues");
    const hall = within(screen.getByTestId(`hotel-venue-${BALLROOM.id}`));
    expect(hall.getByText("A pillarless hall overlooking the lake.")).toBeOnTheScreen();
    expect(hall.getByText("Banquet 500, reception 900, theatre 700")).toBeOnTheScreen();
    expect(hall.getByText("Floor area 1,200 m²")).toBeOnTheScreen();
    expect(hall.getByText("Stage, Dance floor")).toBeOnTheScreen();
    const terrace = within(screen.getByTestId(`hotel-venue-${TERRACE.id}`));
    expect(terrace.getByText("On request")).toBeOnTheScreen();
  });
});

describe("the rest of the hotel's tabs", () => {
  it("lists the rooms with how many, how many they sleep and what is in them", async () => {
    await show({ rooms: [SUITE] });
    await openTab("Rooms");
    const suite = within(screen.getByTestId(`hotel-room-${SUITE.id}`));
    expect(suite.getByText("Lake-View Suite")).toBeOnTheScreen();
    expect(suite.getByText("24 rooms, sleeps 3, 65 m²")).toBeOnTheScreen();
    expect(suite.getByText("Corner suites facing Lake Pichola.")).toBeOnTheScreen();
    expect(suite.getByText("Balcony, Mini-bar")).toBeOnTheScreen();
  });

  it("says what the kitchen cooks and what a plate costs", async () => {
    await show({
      food: { ...NO_FOOD, cuisines: ["Indian"], isPureVegetarian: true },
      rates: ratesOf("verified"),
    });
    await openTab("Menus");
    const kitchen = within(screen.getByTestId("hotel-kitchen"));
    expect(kitchen.getByText("Indian. Pure vegetarian.")).toBeOnTheScreen();
    expect(kitchen.getByText("Veg, ₹3,200–3,800 a plate")).toBeOnTheScreen();
  });

  it("shows earlier weddings, and that each family said yes (GP-20)", async () => {
    await show({ references: [REFERENCE, { ...REFERENCE, id: SUITE.id, guestCount: 1200 }] });
    await openTab("Weddings");
    expect(screen.getByText("Shown with each family’s permission.")).toBeOnTheScreen();
    expect(screen.getAllByText("Wedding in 2025")).toHaveLength(2);
    expect(screen.getAllByText("A three-day lakeside wedding.")).toHaveLength(2);
    expect(screen.getByText("320 guests")).toBeOnTheScreen();
    expect(screen.getByText("1,200 guests")).toBeOnTheScreen();
  });

  it("lists what the hotel has under About", async () => {
    await show({ facilities: ["Spa", "Valet parking"] });
    await openTab("About");
    const about = within(screen.getByTestId("hotel-about"));
    expect(about.getByText("What it has")).toBeOnTheScreen();
    expect(about.getByText("Spa")).toBeOnTheScreen();
    expect(about.getByText("Valet parking")).toBeOnTheScreen();
  });
});
