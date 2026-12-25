import { pendingFetch } from "../../test/api";
import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen, within } from "../../test/render";
import { savedHotelStaffFixture, staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelDetailsScreen } from "./hotel-details-screen";
import {
  CONTACT_ID,
  failure,
  HOTEL_ID,
  hotelContactViewFixture,
  hotelProfileDetailFixture,
  hotelStaffDetailViewFixture,
  ok,
  ROOM_ID,
  roomCategoryViewFixture,
  routedFetch,
  VENUE_ID,
  venueViewFixture,
  type FetchFn,
} from "./hotels-admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

/** The boards' width, where every column has room; narrower windows fold the size under the name. */
const BOARD = 1440;
let mockWidth = BOARD;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));

interface Captured {
  createdRoom?: unknown;
  deletedMethod?: string | undefined;
}

/** The hotel detail with one of each subresource, as the screen reads it. */
function loadedDetail() {
  return hotelStaffDetailViewFixture({
    rooms: [roomCategoryViewFixture()],
    venues: [venueViewFixture()],
    contacts: [hotelContactViewFixture()],
  });
}

function detailFetch(captured: Captured): FetchFn {
  return routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(loadedDetail()),
    [`/hotels-admin/hotels/${HOTEL_ID}/rooms`]: (init) => {
      captured.createdRoom = JSON.parse(String(init?.body));
      return ok(roomCategoryViewFixture());
    },
    [`/hotels-admin/hotels/${HOTEL_ID}/contacts/${CONTACT_ID}`]: (init) => {
      captured.deletedMethod = init?.method;
      return ok({ id: CONTACT_ID });
    },
  });
}

describe("HotelDetailsScreen", () => {
  beforeEach(() => {
    mockWidth = BOARD;
  });

  it("shows the loading state while the hotel loads", async () => {
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, pendingFetch);
    expect(await screen.findByTestId("details-loading")).toBeOnTheScreen();
  });

  it("shows an error with a retry when the hotel fails to load", async () => {
    const fetch = routedFetch({
      [`/hotels-admin/hotels/${HOTEL_ID}`]: () => failure("internal", 500),
    });
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("lists the rooms, venues and contacts, the person to ask first tagged", async () => {
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, detailFetch({}));
    expect(await screen.findByText("One kind of room")).toBeOnTheScreen();
    expect(screen.getByText("Deluxe Lake View")).toBeOnTheScreen();
    expect(screen.getByText("20 rooms")).toBeOnTheScreen();
    expect(screen.getByText("Sleeps 3, 45 m²")).toBeOnTheScreen();
    expect(screen.getByText("Grand Ballroom")).toBeOnTheScreen();
    expect(screen.getByText("Ballroom, indoor, seats 300")).toBeOnTheScreen();
    expect(screen.getByText("500 standing, 400 in rows, 500 m²")).toBeOnTheScreen();
    expect(screen.getByText("Events Manager")).toBeOnTheScreen();
    expect(screen.getByText("+911234567801, priya@lakeside.example")).toBeOnTheScreen();
    expect(screen.getByText("Priya Sharma")).toBeOnTheScreen();
    expect(screen.getByText("Ask first")).toBeOnTheScreen();
    // The RESTRICTED-CONTACT marker stays once there are contacts, not only while there are none.
    const contacts = screen.getByTestId("hotel-contacts-column");
    expect(within(contacts).getByText("Only the team sees this")).toBeOnTheScreen();
  });

  it("folds a venue's size under its name where the table has no room for it", async () => {
    mockWidth = 768;
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, detailFetch({}));
    expect(
      await screen.findByText("Ballroom, indoor, seats 300, 500 standing, 400 in rows, 500 m²"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("500 standing, 400 in rows, 500 m²")).toBeNull();
  });

  it("leaves the contacts out, not empty, for a reader without the contacts grant (D-171)", async () => {
    const detail = hotelProfileDetailFixture({ rooms: [roomCategoryViewFixture()] });
    const fetch = routedFetch({ [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(detail) });
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, fetch);
    expect(await screen.findByText("Deluxe Lake View")).toBeOnTheScreen();
    expect(screen.getByTestId("venue-section")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-contacts-column")).toBeNull();
    expect(screen.queryByText("People to ring")).toBeNull();
  });

  it("adds a room from the rooms section", async () => {
    const captured: Captured = {};
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, detailFetch(captured));
    await fireEvent.press(await screen.findByTestId("room-section-add"));
    await fireEvent.changeText(await screen.findByTestId("room-name"), "Garden Suite");
    await fireEvent.press(screen.getByTestId("room-edit-submit"));
    expect(await screen.findByText("Room added")).toBeOnTheScreen();
    expect(captured.createdRoom).toMatchObject({ name: "Garden Suite" });
  });

  it("opens the editor seeded from a row when its edit is pressed", async () => {
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, detailFetch({}));
    await fireEvent.press(await screen.findByTestId(`room-${ROOM_ID}-edit`));
    expect(await screen.findByDisplayValue("Deluxe Lake View")).toBeOnTheScreen();
  });

  it("removes a contact after confirming", async () => {
    const captured: Captured = {};
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, detailFetch(captured));
    await fireEvent.press(await screen.findByTestId(`contact-${CONTACT_ID}-delete`));
    expect(await screen.findByText(/Remove Priya Sharma/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("contact-remove-confirm"));
    expect(await screen.findByText("Priya Sharma removed")).toBeOnTheScreen();
    expect(captured.deletedMethod).toBe("DELETE");
  });

  it("retires a room, and names the rate items that keep a venue from being retired (D-200)", async () => {
    const retired: string[] = [];
    const priced = {
      error: {
        code: "conflict",
        message: "Live rate cards still price this row: retire or edit them first",
        details: [{ path: "rateItems", message: "2 live rate items price it" }],
      },
    };
    const fetch = routedFetch({
      [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(loadedDetail()),
      [`/hotels-admin/hotels/${HOTEL_ID}/rooms/${ROOM_ID}/retire`]: (init) => {
        retired.push(init?.method ?? "GET");
        return ok({ id: ROOM_ID, kind: "room" });
      },
      [`/hotels-admin/hotels/${HOTEL_ID}/venues/${VENUE_ID}/retire`]: () =>
        new Response(JSON.stringify(priced), { status: 409 }),
    });
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, fetch);
    await fireEvent.press(await screen.findByTestId(`room-${ROOM_ID}-delete`));
    expect(await screen.findByText(/Retire Deluxe Lake View/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("room-remove-confirm"));
    expect(await screen.findByText("Deluxe Lake View retired")).toBeOnTheScreen();
    expect(retired).toEqual(["POST"]);

    await fireEvent.press(screen.getByTestId(`venue-${VENUE_ID}-delete`));
    await fireEvent.press(await screen.findByTestId("venue-remove-confirm"));
    expect(await screen.findByText("Could not retire the venue")).toBeOnTheScreen();
    expect(screen.getByText("2 live rate items price it")).toBeOnTheScreen();
  });

  it("names the clients who saved the hotel, for the Hotel team, asking for this hotel's savers", async () => {
    const asked: string[] = [];
    const fetch: FetchFn = (input, init) => {
      asked.push(String(input));
      return routedFetch({
        [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(loadedDetail()),
        "/me": () => ok(staffMeFixture(["HT"])),
        "/hotels-admin/saved-hotels": () =>
          ok({ items: [savedHotelStaffFixture()], nextCursor: null }),
      })(input, init);
    };
    await renderAsStaff("HT", <HotelDetailsScreen hotelId={HOTEL_ID} />, fetch);
    const panel = await screen.findByTestId("hotel-saved-by-clients");
    expect(await within(panel).findByText("Saved by 1 client")).toBeOnTheScreen();
    expect(within(panel).getByText("The Sharma wedding")).toBeOnTheScreen();
    expect(asked.find((url) => url.includes("/hotels-admin/saved-hotels"))).toContain(
      `hotelId=${HOTEL_ID}`,
    );
  });
});
