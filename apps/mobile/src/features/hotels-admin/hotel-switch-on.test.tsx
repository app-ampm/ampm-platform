import { fireEvent, screen, within } from "../../test/render";
import { HotelProfileScreen } from "./hotel-profile-screen";
import { profileEditorFetch, type CapturedSave } from "./hotel-profile.test-utils";
import {
  DESTINATION_ID,
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  renderWithApi,
  venueViewFixture,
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
  usePreventRemove: () => () => undefined,
}));

const SHOWN_PHOTO = mediaAssetFixture({ visibility: "client", rightsStatus: "licensed" });
/** A draft with everything a client needs to see: words, a venue, and (as a route) a photo. */
const readyDraft = () =>
  hotelStaffDetailViewFixture({
    status: "draft",
    descriptionClient: "A quiet palace on the lake.",
    venues: [venueViewFixture()],
  });

const save = () => fireEvent.press(screen.getByTestId("hotel-profile-submit"));

/** Opens the form on a hotel and picks Active. */
async function editAndSwitchOn(captured: CapturedSave, options: object): Promise<void> {
  await renderWithApi(
    <HotelProfileScreen hotelId={HOTEL_ID} />,
    profileEditorFetch(captured, options),
  );
  await fireEvent.press(await screen.findByTestId("hotel-status-active"));
}

beforeEach(() => jest.clearAllMocks());

describe("Switching a hotel on for clients", () => {
  it("says what a new hotel still needs, and saves it only when told to", async () => {
    const captured: CapturedSave = {};
    await renderWithApi(<HotelProfileScreen />, profileEditorFetch(captured));
    await fireEvent.changeText(await screen.findByTestId("hotel-name"), "Cliff House");
    await fireEvent.press(await screen.findByTestId("hotel-destination"));
    await fireEvent.press(await screen.findByTestId(`hotel-destination-option-${DESTINATION_ID}`));
    await fireEvent.press(screen.getByTestId("hotel-status-active"));
    await save();

    const sheet = within(await screen.findByTestId("hotel-switch-on"));
    expect(sheet.getByText("Show Cliff House to clients?")).toBeOnTheScreen();
    expect(sheet.getByText("A few words for clients")).toBeOnTheScreen();
    expect(sheet.getByText("At least one room or venue")).toBeOnTheScreen();
    expect(sheet.getByText("At least one photo clients can see")).toBeOnTheScreen();
    expect(sheet.queryByText("A place that is switched on")).toBeNull();

    await fireEvent.press(sheet.getByRole("button", { name: "Go back" }));
    expect(screen.queryByTestId("hotel-switch-on")).toBeNull();
    expect(captured.created).toBeUndefined();

    await save();
    await fireEvent.press(await screen.findByTestId("hotel-switch-on-confirm"));
    expect(await screen.findByText("Hotel added")).toBeOnTheScreen();
    expect(captured.created).toMatchObject({ name: "Cliff House", status: "active" });
  });

  it("asks the same of a draft being switched on, naming only what is missing", async () => {
    const captured: CapturedSave = {};
    const inside = mediaAssetFixture({ visibility: "internal" });
    await editAndSwitchOn(captured, { hotel: readyDraft(), photos: [inside] });
    await save();
    const sheet = within(await screen.findByTestId("hotel-switch-on"));
    expect(sheet.getByText("At least one photo clients can see")).toBeOnTheScreen();
    expect(sheet.queryByText("A few words for clients")).toBeNull();
    expect(sheet.queryByText("At least one room or venue")).toBeNull();
    expect(captured.updated).toBeUndefined();
  });

  it("switches a finished hotel on without a question", async () => {
    const captured: CapturedSave = {};
    await editAndSwitchOn(captured, { hotel: readyDraft(), photos: [SHOWN_PHOTO] });
    await save();
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-switch-on")).toBeNull();
    expect(captured.updated).toEqual({ status: "active" });
  });

  it("does not ask about a hotel that is on already", async () => {
    const captured: CapturedSave = {};
    const hotel = hotelStaffDetailViewFixture({ status: "active", descriptionClient: null });
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      profileEditorFetch(captured, { hotel, photos: [] }),
    );
    await fireEvent.changeText(await screen.findByTestId("hotel-rooms"), "150");
    await save();
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    expect(captured.updated).toEqual({ totalRooms: 150 });
  });

  it("names a field to correct before it asks", async () => {
    const captured: CapturedSave = {};
    await editAndSwitchOn(captured, { hotel: readyDraft(), photos: [] });
    await fireEvent.changeText(screen.getByTestId("hotel-name"), "");
    await save();
    expect(await screen.findByText("Check the highlighted fields")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-switch-on")).toBeNull();
    expect(captured.updated).toBeUndefined();
  });
});
