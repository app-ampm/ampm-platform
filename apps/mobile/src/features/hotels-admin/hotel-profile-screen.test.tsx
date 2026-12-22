import { act, fireEvent, screen, waitFor } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelProfileScreen } from "./hotel-profile-screen";
import { profileEditorFetch, type CapturedSave } from "./hotel-profile.test-utils";
import {
  DESTINATION_ID,
  destinationListItemFixture,
  failure,
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: () => true,
};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  // Leaving is tested with the real router (hotel-profile-leaving.test.tsx).
  usePreventRemove: () => () => undefined,
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const NOTES = "Synthetic internal note";

/** The hotel as a reader of its notes gets it, and as someone who cannot read them does. */
const withNotes = () => hotelStaffDetailViewFixture({ internalRating: 4, internalNotes: NOTES });
function withoutNotes() {
  const { internalRating: _rating, internalNotes: _notes, ...profile } = withNotes();
  return profile;
}

/** Changes the rooms, saves, and waits for the update to land. */
async function saveRoomsChange(): Promise<void> {
  await fireEvent.changeText(await screen.findByTestId("hotel-rooms"), "150");
  await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
  expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
}

beforeEach(() => jest.clearAllMocks());

describe("HotelProfileScreen", () => {
  it("adds a hotel: fills the name, picks a destination and posts the profile", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen />, profileEditorFetch(captured));
    await fireEvent.changeText(await screen.findByTestId("hotel-name"), "Cliff House");
    await fireEvent.press(await screen.findByTestId("hotel-destination"));
    await fireEvent.press(await screen.findByTestId(`hotel-destination-option-${DESTINATION_ID}`));
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel added")).toBeOnTheScreen();
    expect(captured.created).toMatchObject({
      name: "Cliff House",
      destinationId: DESTINATION_ID,
      status: "draft",
    });
  });

  it("blocks submit and names a missing required field", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen />, profileEditorFetch(captured));
    await fireEvent.press(await screen.findByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Give the hotel a name")).toBeOnTheScreen();
    expect(screen.getByText("Check the highlighted fields")).toBeOnTheScreen();
    expect(captured.created).toBeUndefined();
  });

  it("names an error in a lower panel when it blocks the save, and sends nothing", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, profileEditorFetch(captured));
    await fireEvent.changeText(await screen.findByTestId("hotel-maps-url"), "https://example.com");
    await fireEvent.changeText(screen.getByTestId("hotel-min-nights"), "0");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    // The toast is announced and names the first field to fix, wherever it sits on the page.
    expect(await screen.findByText("Check the highlighted fields")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Google Maps link: Use an https Google Maps link (google.com/maps or maps.app.goo.gl)",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Use an https Google Maps link (google.com/maps or maps.app.goo.gl)"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Fewest nights is a whole number, from 1 to 60")).toBeOnTheScreen();
    expect(captured.updated).toBeUndefined();
  });

  it("checks a PIN against the destination's country, India here", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, profileEditorFetch(captured));
    await screen.findByTestId("hotel-destination");
    await fireEvent.changeText(screen.getByTestId("hotel-postal-code"), "013001");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(
      await screen.findByText("A PIN code is 6 digits and does not start with 0"),
    ).toBeOnTheScreen();
    expect(captured.updated).toBeUndefined();
    await fireEvent.changeText(screen.getByTestId("hotel-postal-code"), "313 001");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    expect(captured.updated).toEqual({ postalCode: "313 001" });
  });

  it("edits a hotel: seeds from its profile and patches only what changed", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, profileEditorFetch(captured));
    await screen.findByDisplayValue("The Lakeside Palace");
    await fireEvent.changeText(screen.getByTestId("hotel-rooms"), "150");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    // An untouched field is left out, so the save cannot write back a value an import set meanwhile.
    expect(captured.updated).toEqual({ totalRooms: 150 });
  });

  it("keeps what is typed when a newer copy of the hotel arrives, and takes the rest from it", async () => {
    const captured: CapturedSave = {};
    let hotel = hotelStaffDetailViewFixture({ totalRooms: 120 });
    const fetch: FetchFn = (input, init) => profileEditorFetch(captured, { hotel })(input, init);
    const queryClient = await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, fetch);
    await fireEvent.changeText(await screen.findByTestId("hotel-brand"), "Example Collection");
    hotel = hotelStaffDetailViewFixture({ totalRooms: 140, brand: "From an import" });
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(screen.getByTestId("hotel-rooms")).toHaveDisplayValue("140"));
    expect(screen.getByTestId("hotel-brand")).toHaveDisplayValue("Example Collection");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    expect(captured.updated).toEqual({ brand: "Example Collection" });
  });

  it("goes back without a request when nothing changed", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, profileEditorFetch(captured));
    await screen.findByDisplayValue("The Lakeside Palace");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(captured.updated).toBeUndefined();
  });

  it("lets staff retry when the destinations fail to load", async () => {
    let calls = 0;
    const fetch = routedFetch({
      "/hotels-admin/destinations": () => {
        calls += 1;
        return calls === 1
          ? failure("internal", 500)
          : ok({ items: [destinationListItemFixture()] });
      },
    });
    await renderWithApi(<HotelProfileScreen />, fetch);
    await fireEvent.press(await screen.findByTestId("hotel-destination-retry"));
    expect(await screen.findByTestId("hotel-destination")).toBeOnTheScreen();
  });

  it("guides staff to add a destination first when none exist", async () => {
    await renderWithApi(
      <HotelProfileScreen />,
      routedFetch({ "/hotels-admin/destinations": () => ok({ items: [] }) }),
    );
    expect(
      await screen.findByText("Every hotel belongs to a place. Add one first."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-destination")).toBeNull();
    // No way to Destinations for a role that may not add one.
    expect(screen.queryByTestId("hotel-destination-add")).toBeNull();
  });

  it("offers the way to Destinations when none exist and the role may add one", async () => {
    await renderWithApi(
      <HotelProfileScreen />,
      routedFetch({
        "/hotels-admin/destinations": () => ok({ items: [] }),
        "/me": () => ok(staffMeFixture(["HT"])),
      }),
    );
    await fireEvent.press(await screen.findByTestId("hotel-destination-add"));
    expect(mockRouter.push).toHaveBeenCalledWith("/hotels-admin/destinations");
  });

  it("says so to a role that changes no hotel, before they type anything", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      profileEditorFetch({}, { me: staffMeFixture(["SM"]) }),
    );
    expect(await screen.findByText("Not available for your role")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-profile-submit")).toBeNull();
  });

  describe("the internal rating and notes (D-171)", () => {
    it("shows them to the Hotel team, seeded, and sends what they change", async () => {
      const captured: CapturedSave = {};
      await renderWithApi(
        <HotelProfileScreen hotelId={HOTEL_ID} />,
        profileEditorFetch(captured, { hotel: withNotes(), me: staffMeFixture(["HT"]) }),
      );
      expect(await screen.findByTestId("hotel-internal")).toBeOnTheScreen();
      expect(screen.getByDisplayValue(NOTES)).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId("hotel-internal-rating"), "5");
      await saveRoomsChange();
      expect(captured.updated).toEqual({ totalRooms: 150, internalRating: 5 });
    });

    it("leaves them out of the form and the body for someone who reads but may not change them", async () => {
      const captured: CapturedSave = {};
      const me = staffMeFixture(
        [],
        [
          "hotels.hotel_profiles_client_fields.update:all",
          "hotels.hotel_internal_rating_notes.read:all",
        ],
      );
      await renderWithApi(
        <HotelProfileScreen hotelId={HOTEL_ID} />,
        profileEditorFetch(captured, { hotel: withNotes(), me }),
      );
      await screen.findByDisplayValue("The Lakeside Palace");
      await saveRoomsChange();
      expect(screen.queryByTestId("hotel-internal")).toBeNull();
      expect(captured.updated).toMatchObject({ totalRooms: 150 });
      expect(captured.updated).not.toHaveProperty("internalNotes");
      expect(captured.updated).not.toHaveProperty("internalRating");
    });

    it("never wipes notes a custom profile editor cannot read, even holding the notes key", async () => {
      const captured: CapturedSave = {};
      const me = staffMeFixture(
        [],
        [
          "hotels.hotel_profiles_client_fields.update:all",
          "hotels.hotel_internal_rating_notes.update:all",
        ],
      );
      let askedMe = false;
      const fetch: FetchFn = (input, init) => {
        if (String(input).endsWith("/me")) askedMe = true;
        return profileEditorFetch(captured, { hotel: withoutNotes(), me })(input, init);
      };
      await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, fetch);
      await waitFor(() => expect(askedMe).toBe(true));
      await saveRoomsChange();
      expect(screen.queryByTestId("hotel-internal")).toBeNull();
      expect(captured.updated).not.toHaveProperty("internalNotes");
      expect(captured.updated).not.toHaveProperty("internalRating");
    });
  });
});
