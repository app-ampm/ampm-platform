import type { StaffRoleCode } from "@ampm/core";

import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelRecordHeader } from "./hotel-record-header";
import type { HotelRecordSection } from "./hotel-record.format";
import {
  destinationListItemFixture,
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  ok,
  renderWithApi,
  routedFetch,
} from "./hotels-admin.test-utils";

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const destinationsFetch = routedFetch({
  "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
});

async function renderHeader(section: HotelRecordSection, loaded = true): Promise<void> {
  const hotel = loaded ? hotelStaffDetailViewFixture() : undefined;
  await renderAsStaff(
    "HT",
    <HotelRecordHeader hotelId={HOTEL_ID} section={section} hotel={hotel} />,
    destinationsFetch,
  );
}

beforeEach(() => jest.clearAllMocks());

describe("HotelRecordHeader (T5)", () => {
  it("titles the record with the hotel's name, over where it is and how big", async () => {
    await renderHeader("rates");
    expect(screen.getByRole("header", { name: "The Lakeside Palace" })).toBeOnTheScreen();
    expect(screen.getByText(/^(Lake Pichola, )?Udaipur/)).toBeOnTheScreen();
    // Not the section's name: the tab strip says which section this is.
    expect(screen.queryByRole("header", { name: "Rates" })).toBeNull();
  });

  it("selects this page's tab in an underline strip of the record's sections", async () => {
    await renderHeader("rates");
    expect(screen.getByRole("tab", { name: "Rates" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "About" })).not.toBeSelected();
    expect(screen.getByRole("tab", { name: "Photos" })).not.toBeSelected();
    // The underline strip has no pill track around its tabs.
    expect(screen.getByTestId("hotel-record-tabs").props.className).not.toContain("rounded-full");
  });

  it("replaces the page with another section's, so back still leads to the catalogue", async () => {
    await renderHeader("media");
    await fireEvent.press(screen.getByRole("tab", { name: "About" }));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/details",
      params: { hotelId: HOTEL_ID },
    });
    await fireEvent.press(screen.getByRole("tab", { name: "Rates" }));
    expect(mockRouter.replace).toHaveBeenLastCalledWith({
      pathname: "/hotels-admin/[hotelId]/rates",
      params: { hotelId: HOTEL_ID },
    });
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("stays put when the open section's tab is pressed", async () => {
    await renderHeader("media");
    await fireEvent.press(screen.getByRole("tab", { name: "Photos" }));
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("goes back to the catalogue", async () => {
    await renderHeader("details");
    await fireEvent.press(screen.getByRole("button", { name: "Hotels" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/hotels-admin");
  });

  it("takes a page's own line in place of the hotel's facts", async () => {
    await renderAsStaff(
      "HT",
      <HotelRecordHeader
        hotelId={HOTEL_ID}
        section="rates"
        hotel={hotelStaffDetailViewFixture()}
        line="Rates for 1 October 2026 to 31 March 2027"
      />,
      destinationsFetch,
    );
    expect(screen.getByText("Rates for 1 October 2026 to 31 March 2027")).toBeOnTheScreen();
    expect(screen.queryByText(/Udaipur/)).toBeNull();
  });

  it("leaves what clients see to the hotel's own card on its first page", async () => {
    await renderHeader("details");
    expect(screen.queryByTestId("hotel-preview-as-client")).toBeNull();
  });

  it("opens what clients see from the record's actions", async () => {
    await renderHeader("rates");
    await fireEvent.press(screen.getByTestId("hotel-preview-as-client"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/preview",
      params: { hotelId: HOTEL_ID },
    });
  });

  it("says a hotel is a draft, and nothing beside the name of an active one", async () => {
    await renderHeader("details");
    expect(screen.queryByTestId("hotel-status")).toBeNull();
    await renderWithApi(
      <HotelRecordHeader
        hotelId={HOTEL_ID}
        section="details"
        hotel={hotelStaffDetailViewFixture({ status: "draft" })}
      />,
      destinationsFetch,
    );
    expect(screen.getByTestId("hotel-status")).toHaveTextContent("Draft");
  });

  it("opens the hotel's form from the record's actions, the one already begun if there is one", async () => {
    await renderHeader("details");
    await fireEvent.press(screen.getByTestId("hotel-edit-profile"));
    expect(mockRouter.navigate).toHaveBeenCalledWith(
      { pathname: "/hotels-admin/[hotelId]/edit", params: { hotelId: HOTEL_ID } },
      { dangerouslySingular: true },
    );
  });

  it("shows the Files tab to a role that reads documents, and opens it in place", async () => {
    await renderWithApi(
      <HotelRecordHeader
        hotelId={HOTEL_ID}
        section="rates"
        hotel={hotelStaffDetailViewFixture()}
      />,
      routedFetch({ "/me": () => ok(staffMeFixture(["SM"])) }),
    );
    await fireEvent.press(await screen.findByRole("tab", { name: "Files" }));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/hotels-admin/[hotelId]/documents",
      params: { hotelId: HOTEL_ID },
    });
  });

  it.each<[StaffRoleCode, string[]]>([
    ["HT", ["About", "Rates", "Photos", "Past weddings", "Files"]],
    ["PM", ["About", "Rates", "Photos", "Past weddings", "Files"]],
    // The server closes a hotel's photos to Sales, so the strip has no way to them.
    ["SM", ["About", "Rates", "Past weddings", "Files"]],
    ["FA", ["About", "Rates"]],
    ["CD", ["About", "Photos"]],
    // One tab alone would be a choice of nothing.
    ["RG", []],
  ])("has for %s only the tabs whose pages open", async (role, names) => {
    await renderAsStaff(
      role,
      <HotelRecordHeader
        hotelId={HOTEL_ID}
        section="details"
        hotel={hotelStaffDetailViewFixture()}
      />,
      destinationsFetch,
    );
    expect(screen.queryAllByRole("tab").map((tab) => tab.props.accessibilityLabel)).toEqual(names);
  });

  it.each<StaffRoleCode>(["SM", "PM", "CD", "VC", "RG", "HL", "FA"])(
    "offers %s what clients see and no Edit, which the server would refuse",
    async (role) => {
      await renderAsStaff(
        role,
        <HotelRecordHeader
          hotelId={HOTEL_ID}
          section="rates"
          hotel={hotelStaffDetailViewFixture()}
        />,
        destinationsFetch,
      );
      expect(screen.getByTestId("hotel-preview-as-client")).toBeOnTheScreen();
      expect(screen.queryByTestId("hotel-edit-profile")).toBeNull();
    },
  );

  it("names no hotel and offers no profile edit until the hotel has loaded", async () => {
    await renderHeader("details", false);
    expect(screen.getByRole("header", { name: "Hotel" })).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-edit-profile")).toBeNull();
  });
});
