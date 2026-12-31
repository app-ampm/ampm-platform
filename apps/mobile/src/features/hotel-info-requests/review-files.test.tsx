import { Linking } from "react-native";

import { hotelFormRevisionAnswersOf, type HotelInfoRequestSubmissionFile } from "@ampm/core";

import { TEST_API_BASE } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { RequestReviewScreen } from "./request-review-screen";
import {
  ok,
  renderWithApi,
  REQUEST_ID,
  requestFullFixture,
  requestSubmissionFixture,
  routedFetch,
  staffMeFixture,
} from "./info-requests.test-utils";
import { fileFacts, fileGroupsOf, opensFileInBrowser } from "./review-files.format";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    replace: jest.fn(),
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

/* The files a hotel sent with its form, in the staff review (D-197 §3; TW-100). Synthetic data only. */

const REQUEST = `/hotels-admin/info-requests/${REQUEST_ID}`;
const ROOM_ROW = "018f0000-0000-7000-8000-0000000c2a01";
const LINK_PATH = "/documents/links/018f0000-0000-7000-8000-0000000c2b01/token";

const file = (
  overrides: Partial<HotelInfoRequestSubmissionFile>,
): HotelInfoRequestSubmissionFile => ({
  id: "018f0000-0000-7000-8000-0000000c2f01",
  slot: "fact_sheet",
  rowId: null,
  name: "fact-sheet.pdf",
  caption: null,
  kind: "pdf",
  sizeBytes: 2_516_582,
  keptAs: "document",
  uploadedBy: "Asha Rao",
  storedAt: "2026-12-15T10:00:00.000Z",
  isRemoved: false,
  ...overrides,
});

const ANSWERS = hotelFormRevisionAnswersOf({
  rooms: {
    schemaVersion: 1,
    noChanges: false,
    answers: { rows: [{ rowId: ROOM_ROW, name: "Deluxe" }] },
  },
});

const FILES = [
  file({
    id: "018f0000-0000-7000-8000-0000000c2f02",
    slot: "photo_room",
    rowId: ROOM_ROW,
    name: "deluxe.jpg",
    kind: "jpeg",
    keptAs: "photo",
    caption: "Lake view",
  }),
  file({}),
  file({
    id: "018f0000-0000-7000-8000-0000000c2f03",
    slot: "food_menu",
    name: "rates.xlsx",
    kind: "xlsx",
    isRemoved: true,
  }),
];

describe("fileGroupsOf and fileFacts", () => {
  it("groups by slot in the form's order, a row's photos under the row's name", () => {
    expect(
      fileGroupsOf(FILES, ANSWERS).map((group) => [group.heading, group.files.length]),
    ).toEqual([
      ["Property fact sheet", 1],
      ["Food menu", 1],
      ["Photos of Deluxe", 1],
    ]);
  });

  it("names a file's kind, size, sender and day, and opens photos and PDFs in the browser", () => {
    expect(fileFacts(file({}))).toBe("PDF, 2.4 MB, sent by Asha Rao, 15 December 2026");
    expect(opensFileInBrowser(file({}))).toBe(true);
    expect(opensFileInBrowser(file({ kind: "xlsx" }))).toBe(false);
    expect(opensFileInBrowser(file({ kind: "webp", keptAs: "photo" }))).toBe(true);
  });
});

describe("ReviewFiles (TW-100)", () => {
  async function renderWithFiles(sent: string[]) {
    await renderWithApi(
      <RequestReviewScreen requestId={REQUEST_ID} />,
      routedFetch({
        "/me": () => ok(staffMeFixture(["HT"])),
        [REQUEST]: () => ok(requestFullFixture({ status: "submitted" })),
        [`${REQUEST}/submission`]: () =>
          ok(requestSubmissionFixture({ answers: ANSWERS, files: FILES })),
        [`${REQUEST}/files/018f0000-0000-7000-8000-0000000c2f01/link`]: (init) => {
          sent.push(init?.method ?? "GET");
          return ok({ url: LINK_PATH, expiresAt: "2026-12-15T10:15:00.000Z" });
        },
      }),
    );
  }

  it("lists each file under its group, marks one removed since, and opens one through a minted link", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const sent: string[] = [];
    await renderWithFiles(sent);
    const files = await screen.findByTestId("review-files");
    expect(within(files).getByText("Photos of Deluxe")).toBeOnTheScreen();
    expect(within(files).getByText("Lake view")).toBeOnTheScreen();
    expect(within(files).getByText("They took this out later")).toBeOnTheScreen();
    expect(within(files).getByRole("button", { name: "Download rates.xlsx" })).toBeOnTheScreen();
    await fireEvent.press(within(files).getByRole("button", { name: "Open fact-sheet.pdf" }));
    await waitFor(() => expect(open).toHaveBeenCalledWith(`${TEST_API_BASE}${LINK_PATH}`));
    expect(sent).toEqual(["POST"]);
  });
});
