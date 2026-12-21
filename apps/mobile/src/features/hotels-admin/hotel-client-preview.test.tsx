import { renderWithApi } from "../../test/api";
import { screen } from "../../test/render";
import { fail, fakeApi, HOTEL, HOTEL_ID, ok } from "../consultancy/consultancy.fixtures";
import { HotelClientPreviewScreen } from "./hotel-client-preview-screen";
import { hotelPreviewNotice } from "./hotel-client-preview.format";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
}));

const PATH = `GET /hotels-admin/hotels/${HOTEL_ID}/client-preview`;

async function renderPreview(response: Parameters<typeof fakeApi>[0][string]): Promise<void> {
  await renderWithApi(
    <HotelClientPreviewScreen hotelId={HOTEL_ID} />,
    fakeApi({ [PATH]: response }),
  );
}

describe("hotelPreviewNotice", () => {
  it("says what the page is for an active hotel, and that clients cannot open a draft or inactive one", () => {
    expect(hotelPreviewNotice({ status: "active", visibleToClients: true }).kind).toBe("info");
    const draft = hotelPreviewNotice({ status: "draft", visibleToClients: false });
    expect(draft).toMatchObject({ kind: "warning", title: "Clients can’t see this hotel yet" });
    expect(draft.text).toContain("is a draft");
    expect(hotelPreviewNotice({ status: "inactive", visibleToClients: false }).text).toContain(
      "is inactive",
    );
  });
});

describe("HotelClientPreviewScreen", () => {
  it("shows the client's hotel page under the preview notice, without the client's actions", async () => {
    await renderPreview(ok({ hotel: HOTEL, status: "active", visibleToClients: true }));
    expect(await screen.findByTestId("hotel-preview-notice")).toBeOnTheScreen();
    expect(screen.getByText("This is what clients see")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(screen.getByText("The Lake Pavilion")).toBeOnTheScreen();
    // Staff look; they neither ask about dates nor keep a list of saved hotels.
    expect(screen.queryByTestId("hotel-ask")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Saved?( hotel)?$/ })).toBeNull();
  });

  it("warns that clients cannot open a draft hotel yet", async () => {
    await renderPreview(ok({ hotel: HOTEL, status: "draft", visibleToClients: false }));
    expect(await screen.findByText("Clients can’t see this hotel yet")).toBeOnTheScreen();
  });

  it("says when the hotel is not there", async () => {
    await renderPreview(fail(404, "not_found"));
    expect(await screen.findByText("Hotel not found")).toBeOnTheScreen();
  });
});
