import type { ErrorDetail, MeResponse } from "@ampm/core";

import { jsonResponse } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelProfileScreen } from "./hotel-profile-screen";
import {
  destinationListItemFixture,
  HOTEL_ID,
  hotelCuisineOptionsFixture,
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

/** The fields the editor moved focus to, in order. */
const mockFocused: string[] = [];
jest.mock("./use-field-focus", () => ({
  useFieldFocus: () => ({
    fieldRef: () => () => undefined,
    focusField: (key: string) => {
      mockFocused.push(key);
    },
  }),
}));

// Worded apart from the editor's own PIN check, so a pass proves the server's refusal reached the field.
const PIN_REFUSED = "Synthetic server refusal: this PIN does not fit the destination";
const CUISINE_REFUSED = "Choose a cuisine from the list, or Other";
const NOTES_REFUSED = "Synthetic server refusal of these notes";

interface RefusingFetchOptions {
  /** The person whose grants decide the internal fields (D-171); no `/me` route when absent. */
  readonly me?: MeResponse | undefined;
  /** The destination list never answers, as while it is still loading. */
  readonly destinationsLoading?: boolean | undefined;
}

/** The editor's routes, the hotel's update refused as invalid with these details. */
function refusingFetch(
  details: readonly ErrorDetail[],
  { me, destinationsLoading = false }: RefusingFetchOptions = {},
): FetchFn {
  const routes = routedFetch({
    ...(me ? { "/me": () => ok(me) } : {}),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/hotels-admin/cuisine-options": () => ok(hotelCuisineOptionsFixture()),
    [`/hotels-admin/hotels/${HOTEL_ID}`]: (init) =>
      init?.method === "PATCH"
        ? jsonResponse(
            { error: { code: "validation_failed", message: "Validation failed", details } },
            400,
          )
        : ok(hotelStaffDetailViewFixture()),
  });
  return (input, init) =>
    destinationsLoading && String(input).includes("/hotels-admin/destinations")
      ? new Promise<Response>(() => {})
      : routes(input, init);
}

async function save(): Promise<void> {
  await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
}

describe("HotelProfileScreen: a save the server refuses", () => {
  beforeEach(() => {
    mockFocused.length = 0;
  });

  it("puts a PIN refused while the destination list was loading under its field, and focuses it", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch([{ path: "postalCode", message: PIN_REFUSED }], { destinationsLoading: true }),
    );
    await fireEvent.changeText(await screen.findByTestId("hotel-postal-code"), "013001");
    await save();
    // The toast is announced and names the field; the error itself sits under the field.
    expect(await screen.findByText(`PIN code: ${PIN_REFUSED}`)).toBeOnTheScreen();
    expect(screen.getByText("Check the highlighted fields")).toBeOnTheScreen();
    expect(screen.getByText(PIN_REFUSED)).toBeOnTheScreen();
    expect(mockFocused).toEqual(["postalCode"]);
  });

  it("puts a cuisine dropped from the options under the chips, until the choice changes", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch([{ path: "cuisines.0", message: CUISINE_REFUSED }]),
    );
    await fireEvent.press(await screen.findByTestId("hotel-cuisine-asian"));
    await save();
    expect(await screen.findByText(`Cuisines: ${CUISINE_REFUSED}`)).toBeOnTheScreen();
    expect(screen.getByText(CUISINE_REFUSED)).toBeOnTheScreen();
    expect(mockFocused).toEqual(["cuisines"]);
    await fireEvent.press(screen.getByTestId("hotel-cuisine-asian"));
    expect(screen.queryByText(CUISINE_REFUSED)).toBeNull();
  });

  it("puts a refusal of the internal notes under their field, and focuses it", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch([{ path: "internalNotes", message: NOTES_REFUSED }], {
        me: staffMeFixture(["HT"]),
      }),
    );
    const notes = await screen.findByTestId("hotel-internal-notes");
    await fireEvent.changeText(notes, "Synthetic changed note");
    await save();
    expect(await screen.findByText(`Our notes: ${NOTES_REFUSED}`)).toBeOnTheScreen();
    expect(screen.getByText(NOTES_REFUSED)).toBeOnTheScreen();
    expect(mockFocused).toEqual(["internalNotes"]);
  });

  it("names the marked field even when the refusal also names one the editor has no field for", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch(
        [
          { path: "slug", message: "Synthetic refusal" },
          { path: "postalCode", message: PIN_REFUSED },
        ],
        { destinationsLoading: true },
      ),
    );
    await fireEvent.changeText(await screen.findByTestId("hotel-postal-code"), "013001");
    await save();
    expect(await screen.findByText(`PIN code: ${PIN_REFUSED}`)).toBeOnTheScreen();
    expect(screen.getByText("Check the highlighted fields")).toBeOnTheScreen();
    expect(screen.queryByText("Validation failed")).toBeNull();
    expect(mockFocused).toEqual(["postalCode"]);
  });

  it("keeps the plain toast for a refusal naming no field the editor has, marking none", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch([{ path: "slug", message: "Synthetic refusal" }]),
    );
    await fireEvent.changeText(await screen.findByTestId("hotel-rooms"), "150");
    await save();
    expect(await screen.findByText("Could not save the hotel")).toBeOnTheScreen();
    expect(screen.queryByText("Check the highlighted fields")).toBeNull();
    expect(screen.queryByText("Synthetic refusal")).toBeNull();
    expect(mockFocused).toEqual([]);
  });

  it("caps the client description and the internal notes at the 10,000 characters the server takes", async () => {
    await renderWithApi(
      <HotelProfileScreen hotelId={HOTEL_ID} />,
      refusingFetch([], { me: staffMeFixture(["HT"]) }),
    );
    expect(await screen.findByTestId("hotel-internal-notes")).toHaveProp("maxLength", 10_000);
    expect(screen.getByTestId("hotel-description")).toHaveProp("maxLength", 10_000);
  });
});
