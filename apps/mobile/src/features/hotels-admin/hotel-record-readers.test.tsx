import type { StaffRoleCode } from "@ampm/core";

import { renderAsStaff } from "../../test/as-staff";
import { screen } from "../../test/render";
import { HotelDetailsScreen } from "./hotel-details-screen";
import { HotelMediaScreen } from "./hotel-media-screen";
import { HotelRatesScreen } from "./hotel-rates-screen";
import {
  HOTEL_ID,
  hotelContactViewFixture,
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  ok,
  rateCardViewFixture,
  roomCategoryViewFixture,
  routedFetch,
  venueViewFixture,
} from "./hotels-admin.test-utils";

/*
 * A hotel as the roles that only read it have it open, from a client, an enquiry or a wedding: all of what they may
 * read, and none of the buttons the server would refuse them.
 */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const CARD = rateCardViewFixture({ status: "draft" });

const hotelFetch = (cards = [CARD]) =>
  routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () =>
      ok(
        hotelStaffDetailViewFixture({
          rooms: [roomCategoryViewFixture()],
          venues: [venueViewFixture()],
          contacts: [hotelContactViewFixture()],
        }),
      ),
    [`/hotels-admin/hotels/${HOTEL_ID}/rate-cards`]: () => ok({ items: cards }),
    [`/hotels-admin/hotels/${HOTEL_ID}/verifications`]: () => ok({ items: [] }),
    "/media": () => ok({ items: [mediaAssetFixture()], nextCursor: null }),
  });

/** The names of the buttons that would change something. */
const changes = () =>
  screen
    .queryAllByRole("button", { name: /^(Add|New|Edit|Retire|Remove|Close|Copy|Mark)\b/ })
    .map((button) => String(button.props.accessibilityLabel ?? button.props.testID));

describe("A hotel, for a role that only reads it", () => {
  it.each<StaffRoleCode>(["SM", "PM"])(
    "shows %s the venues, rooms and people to ring, with nothing to change",
    async (role) => {
      await renderAsStaff(role, <HotelDetailsScreen hotelId={HOTEL_ID} />, hotelFetch());
      expect(await screen.findByTestId("venue-table")).toBeOnTheScreen();
      expect(screen.getByTestId("room-table")).toBeOnTheScreen();
      expect(screen.getByTestId("contact-section")).toBeOnTheScreen();
      expect(changes()).toEqual([]);
    },
  );

  it("leads Sales to the rates, and not to the photos, which the server closes to them", async () => {
    await renderAsStaff("SM", <HotelDetailsScreen hotelId={HOTEL_ID} />, hotelFetch());
    expect(await screen.findByTestId("hotel-open-rates")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-open-photos")).toBeNull();
    // Nor a card about them, whose "Checking its photos…" could never end.
    expect(screen.queryByTestId("hotel-photos-card")).toBeNull();
  });

  it("leads the design team to the photos, and not to the rates", async () => {
    await renderAsStaff("CD", <HotelDetailsScreen hotelId={HOTEL_ID} />, hotelFetch());
    expect(await screen.findByTestId("hotel-open-photos")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-open-rates")).toBeNull();
  });

  it("shows Finance a season and its lines, with nothing to change or check", async () => {
    await renderAsStaff("FA", <HotelRatesScreen hotelId={HOTEL_ID} />, hotelFetch());
    expect(await screen.findByTestId(`rate-card-panel-${CARD.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId("rate-lines")).toBeOnTheScreen();
    expect(changes()).toEqual([]);
  });

  it("tells Finance a hotel has no rates yet, without asking them to add some", async () => {
    await renderAsStaff("FA", <HotelRatesScreen hotelId={HOTEL_ID} />, hotelFetch([]));
    expect(await screen.findByText("No rates yet")).toBeOnTheScreen();
    expect(changes()).toEqual([]);
  });

  it("shows the project manager the photos, with none to add, edit or remove", async () => {
    await renderAsStaff("PM", <HotelMediaScreen hotelId={HOTEL_ID} />, hotelFetch());
    expect(await screen.findByTestId("media-list")).toBeOnTheScreen();
    expect(changes()).toEqual([]);
  });

  it("gives the Hotel team the same pages with their buttons", async () => {
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, hotelFetch());
    expect(await screen.findByTestId("venue-section-add")).toBeOnTheScreen();
    expect(changes().length).toBeGreaterThan(6);
  });
});
