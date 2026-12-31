import type * as ReactModule from "react";

import { renderAsStaff } from "../../test/as-staff";
import { act, fireEvent, screen, within } from "../../test/render";
import { HotelDetailsScreen } from "./hotel-details-screen";
import {
  CONTACT_ID,
  destinationListItemFixture,
  HOTEL_ID,
  hotelContactViewFixture,
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  ok,
  roomCategoryViewFixture,
  routedFetch,
  VENUE_ID,
  venueViewFixture,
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

async function renderDetails(): Promise<void> {
  const detail = hotelStaffDetailViewFixture({
    rooms: [roomCategoryViewFixture()],
    venues: [venueViewFixture()],
    contacts: [hotelContactViewFixture()],
    descriptionClient: "A palace on the lake.",
  });
  const old = verificationViewFixture({ status: "stale", nextDueAt: "2026-11-14T09:00:00.000Z" });
  const fetchImpl = routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(detail),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    [`/hotels-admin/hotels/${HOTEL_ID}/verifications`]: () => ok({ items: [old] }),
    "/media": () =>
      ok({
        items: [mediaAssetFixture({ rightsStatus: "licensed", visibility: "client" })],
        nextCursor: null,
      }),
  });
  await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, fetchImpl);
  await screen.findByTestId("details-split");
}

const summary = () => screen.getByTestId(`contact-${CONTACT_ID}-summary`);
const venueSize = () => screen.getByTestId(`venue-${VENUE_ID}-size`);

beforeEach(() => {
  jest.clearAllMocks();
  mockWindow.width = 1440;
});

describe("HotelDetailsScreen from 1024 (Admin-Hotel)", () => {
  it("sets the hotel's venues and rooms beside the team's own facts", async () => {
    await renderDetails();
    expect(screen.getByTestId("details-split").props.className).toContain("flex-row");
    const contacts = screen.getByTestId("hotel-contacts-column");
    expect(within(contacts).getByText("Priya Sharma")).toBeOnTheScreen();
    expect(within(contacts).getByText("Only the team sees this")).toBeOnTheScreen();
    expect(within(contacts).queryByText("Deluxe Lake View")).toBeNull();
    expect(screen.getByRole("tab", { name: "About" })).toBeSelected();
  });

  it("says how the hotel stands and what to do next, on the page's one ivory card", async () => {
    await renderDetails();
    const card = await screen.findByTestId("hotel-standing");
    expect(within(card).getByRole("header", { name: "Its rates are old" })).toBeOnTheScreen();
    expect(within(card).getByText(/^Its rates turned old on /)).toBeOnTheScreen();
    await fireEvent.press(within(card).getByTestId("hotel-next-step"));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/rates",
      params: { hotelId: HOTEL_ID },
    });
    await fireEvent.press(within(card).getByTestId("hotel-preview-as-client"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/preview",
      params: { hotelId: HOTEL_ID },
    });
  });

  it("stacks them on a phone, with every line of a contact and a venue in full", async () => {
    await renderDetails();
    await resizeTo(390);
    expect(screen.getByTestId("details-split").props.className).toContain("flex-col");
    expect(summary().props.numberOfLines).toBeUndefined();
    expect(venueSize().props.numberOfLines).toBeUndefined();
  });

  it("keeps a contact being written when the window crosses 1024, both ways", async () => {
    mockWindow.width = 390;
    await renderDetails();
    await fireEvent.press(screen.getByTestId("contact-section-add"));
    await fireEvent.changeText(await screen.findByTestId("contact-name"), "Ravi Mehta");
    await resizeTo(1440);
    expect(screen.getByTestId("details-split").props.className).toContain("flex-row");
    expect(screen.getByTestId("contact-name")).toHaveDisplayValue("Ravi Mehta");
    await resizeTo(390);
    expect(screen.getByTestId("contact-name")).toHaveDisplayValue("Ravi Mehta");
  });

  it("keeps a room being written when the window crosses 1024, both ways", async () => {
    mockWindow.width = 390;
    await renderDetails();
    await fireEvent.press(screen.getByTestId("room-section-add"));
    await fireEvent.changeText(await screen.findByTestId("room-name"), "Garden Suite");
    await resizeTo(1440);
    expect(screen.getByTestId("room-name")).toHaveDisplayValue("Garden Suite");
    await resizeTo(390);
    expect(screen.getByTestId("room-name")).toHaveDisplayValue("Garden Suite");
  });
});
