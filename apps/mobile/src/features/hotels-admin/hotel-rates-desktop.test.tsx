import type * as ReactModule from "react";

import type { RateCardView, VerificationView } from "@ampm/core";

import { renderAsStaff } from "../../test/as-staff";
import { act, fireEvent, screen, within } from "../../test/render";
import { HotelRatesScreen } from "./hotel-rates-screen";
import {
  destinationListItemFixture,
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  ok,
  RATE_CARD_ID,
  rateCardViewFixture,
  routedFetch,
  verificationViewFixture,
} from "./hotels-admin.test-utils";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain width mock lets React Compiler skip the render).
 */
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

interface Data {
  readonly cards?: RateCardView[];
  readonly verifications?: VerificationView[];
}

async function renderRates({ cards = [rateCardViewFixture()], verifications = [] }: Data = {}) {
  const fetchImpl = routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(hotelStaffDetailViewFixture()),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    [`/hotels-admin/hotels/${HOTEL_ID}/rate-cards`]: () => ok({ items: cards }),
    [`/hotels-admin/hotels/${HOTEL_ID}/verifications`]: () => ok({ items: verifications }),
    "/media": () => ok({ items: [], nextCursor: null }),
  });
  await renderAsStaff("HT", <HotelRatesScreen hotelId={HOTEL_ID} />, fetchImpl);
  await screen.findByTestId(`rate-card-panel-${RATE_CARD_ID}`);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockWindow.width = 1440;
});

describe("HotelRatesScreen from 1024 (Admin-Rates)", () => {
  it("sets the team's terms beside the checks under the season, and stacks them on a phone", async () => {
    await renderRates();
    const split = await screen.findByTestId("rates-split");
    expect(split.props.className).toContain("flex-row");
    expect(await within(split).findByTestId("rates-terms")).toBeOnTheScreen();
    expect(within(split).getByText("Booking terms. Only the team sees this")).toBeOnTheScreen();
    expect(within(split).getByTestId("rates-verification")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Rates" })).toBeSelected();
    await resizeTo(390);
    expect(screen.getByTestId("rates-split").props.className).toContain("flex-col");
  });

  it("says when and how the season was checked, and when it goes old", async () => {
    const check = verificationViewFixture({ nextDueAt: "2027-01-30T09:00:00.000Z" });
    await renderRates({
      cards: [rateCardViewFixture({ status: "verified", verificationId: check.id })],
      verifications: [
        verificationViewFixture({ id: "018f0000-0000-7000-8000-0000000c1202", verifiedAt: null }),
        check,
      ],
    });
    const panel = await screen.findByTestId("rates-verification");
    expect(await within(panel).findByText(/^Checked on 1 November/)).toBeOnTheScreen();
    expect(within(panel).getByText("Phone")).toBeOnTheScreen();
    expect(within(panel).getByText("30 January 2027")).toBeOnTheScreen();
    // The only dated check is the season's own, so there are no others to list.
    expect(within(panel).queryByText("Other checks")).toBeNull();
    expect(screen.queryByTestId("rates-check-now")).toBeNull();
  });

  it("lists the other checks under the season's own", async () => {
    await renderRates({ verifications: [verificationViewFixture()] });
    const panel = await screen.findByTestId("rates-verification");
    expect(await within(panel).findByText("Checked by phone")).toBeOnTheScreen();
    expect(within(panel).getByText(/^1 Nov/)).toBeOnTheScreen();
  });

  it("says the rates are not checked yet when no check covers them", async () => {
    await renderRates({ verifications: [verificationViewFixture({ fieldGroup: "rooms" })] });
    const panel = await screen.findByTestId("rates-verification");
    expect(await within(panel).findByText("Not checked yet")).toBeOnTheScreen();
    expect(within(panel).queryByText("Checks so far")).toBeNull();
    expect(screen.getByTestId("rates-check-now")).toBeOnTheScreen();
  });

  it("keeps a season being written when the window crosses 1024, both ways", async () => {
    mockWindow.width = 390;
    await renderRates();
    await fireEvent.press(screen.getByTestId("rate-card-add"));
    await fireEvent.changeText(await screen.findByTestId("rate-card-name"), "Winter 2026–27");
    await resizeTo(1440);
    expect(screen.getByTestId("rates-split").props.className).toContain("flex-row");
    expect(screen.getByTestId("rate-card-name")).toHaveDisplayValue("Winter 2026–27");
    await resizeTo(390);
    expect(screen.getByTestId("rate-card-name")).toHaveDisplayValue("Winter 2026–27");
  });

  it("keeps a line being written when the window crosses 1024, both ways", async () => {
    mockWindow.width = 390;
    await renderRates();
    await fireEvent.press(screen.getByTestId(`rate-card-${RATE_CARD_ID}-add-item`));
    await fireEvent.changeText(await screen.findByTestId("rate-item-inclusions"), "Breakfast");
    await resizeTo(1440);
    expect(screen.getByTestId("rate-item-inclusions")).toHaveDisplayValue("Breakfast");
    await resizeTo(390);
    expect(screen.getByTestId("rate-item-inclusions")).toHaveDisplayValue("Breakfast");
  });
});
