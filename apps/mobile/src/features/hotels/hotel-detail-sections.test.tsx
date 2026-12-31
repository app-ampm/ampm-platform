import type { HotelDetailView } from "@ampm/core";

import { screen, within } from "../../test/render";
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

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-21T06:30:00.000Z"), advanceTimers: true });
});
afterEach(() => jest.useRealTimers());

describe("what a hotel costs", () => {
  it("leads with the price it is known by, then every other rate with what it is for", async () => {
    await show({ rates: ratesOf("verified") });
    const costs = within(screen.getByTestId("hotel-costs"));
    expect(costs.getByRole("header", { name: "A room here costs about" })).toBeOnTheScreen();
    expect(costs.getByLabelText("₹18,000 to ₹24,000")).toBeOnTheScreen();
    expect(costs.getByText("A night. Breakfast for two")).toBeOnTheScreen();
    expect(costs.getByText(/^Veg plate, /)).toBeOnTheScreen();
    expect(costs.getByText("₹3,200–3,800")).toBeOnTheScreen();
    expect(costs.getByText("18%")).toBeOnTheScreen();
  });

  it("says plainly when it was checked, and that a range is not a quote", async () => {
    await show({ rates: ratesOf("verified") });
    const costs = within(screen.getByTestId("hotel-costs"));
    expect(costs.getByText("Checked by AMPM on 2 November.")).toBeOnTheScreen();
    expect(
      costs.getByText(
        /These are ranges, not a quote\. The hotel confirms prices for your dates\.$/,
      ),
    ).toBeOnTheScreen();
  });

  it("calls an old rate old and still shows its amounts", async () => {
    await show({ rates: ratesOf("stale", undefined, "2026-06-14T06:30:00.000Z") });
    const costs = within(screen.getByTestId("hotel-costs"));
    expect(costs.getByText("Old rates, last checked on 14 June.")).toBeOnTheScreen();
    expect(costs.getByText("₹3,200–3,800")).toBeOnTheScreen();
  });
});

describe("a hotel's venues", () => {
  it("gives each its kind, its numbers and everything else the hotel said", async () => {
    await show({ venues: [BALLROOM, { ...TERRACE, capacityReception: null }] });
    expect(screen.getByRole("header", { name: "The venues" })).toBeOnTheScreen();
    expect(screen.queryByTestId("venue-scale")).toBeNull();
    const hall = within(screen.getByTestId(`hotel-venue-${BALLROOM.id}`));
    expect(hall.getByText("Indoor ballroom, 1,200 m²")).toBeOnTheScreen();
    expect(hall.getByText("500 seated, 900 standing")).toBeOnTheScreen();
    expect(hall.getByText("A pillarless hall overlooking the lake.")).toBeOnTheScreen();
    expect(hall.getByText("Stage, Dance floor")).toBeOnTheScreen();
    const terrace = within(screen.getByTestId(`hotel-venue-${TERRACE.id}`));
    expect(terrace.getByText("The hotel hasn’t said how many it takes")).toBeOnTheScreen();
  });

  it("draws those whose length and width it gave, at one scale", async () => {
    await show({ venues: [{ ...BALLROOM, lengthM: 40, widthM: 30 }, TERRACE] });
    expect(screen.getByRole("header", { name: "The venues, to scale" })).toBeOnTheScreen();
    expect(
      screen.getByText("Each one drawn at the same scale, with tables of ten."),
    ).toBeOnTheScreen();
    expect(screen.getByText("The Lake Terrace")).toBeOnTheScreen();
  });
});

describe("the rest of the hotel's page", () => {
  it("lists the rooms with how many, how many they sleep and what is in them", async () => {
    await show({ rooms: [SUITE] });
    expect(screen.getByRole("header", { name: "24 rooms, sleeping 72" })).toBeOnTheScreen();
    const suite = within(screen.getByTestId(`hotel-room-${SUITE.id}`));
    expect(suite.getByText("Lake-View Suite")).toBeOnTheScreen();
    expect(suite.getByText("24 rooms")).toBeOnTheScreen();
    expect(suite.getByText("Corner suites facing Lake Pichola.")).toBeOnTheScreen();
    expect(suite.getByText("Balcony, Mini-bar")).toBeOnTheScreen();
  });

  it("says what the kitchen cooks, each answer in one line for a screen reader", async () => {
    await show({ food: { ...NO_FOOD, cuisines: ["Indian"], isPureVegetarian: true } });
    const food = within(screen.getByTestId("hotel-food"));
    expect(food.getByLabelText("Pure vegetarian: Yes")).toBeOnTheScreen();
    expect(food.getByLabelText("Cuisines: Indian")).toBeOnTheScreen();
    expect(food.queryByLabelText(/^Alcohol/)).toBeNull();
  });

  it("shows earlier weddings, and that each family said yes (GP-20)", async () => {
    await show({ references: [REFERENCE, { ...REFERENCE, id: SUITE.id, guestCount: 1200 }] });
    const weddings = within(screen.getByTestId("hotel-weddings"));
    expect(weddings.getByText("Shared with each family’s permission.")).toBeOnTheScreen();
    expect(weddings.getAllByText("2025")).toHaveLength(2);
    expect(weddings.getAllByText("A three-day lakeside wedding.")).toHaveLength(2);
    expect(weddings.getByText("320 guests")).toBeOnTheScreen();
    expect(weddings.getByText("1,200 guests")).toBeOnTheScreen();
  });

  it("lists what the hotel has", async () => {
    await show({ facilities: ["Spa", "Valet parking"] });
    const about = within(screen.getByTestId("hotel-about"));
    expect(about.getByRole("header", { name: "At the hotel" })).toBeOnTheScreen();
    expect(about.getByText("Spa")).toBeOnTheScreen();
    expect(about.getByText("Valet parking")).toBeOnTheScreen();
  });
});
