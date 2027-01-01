import { Linking } from "react-native";

import { pickFile } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onWedding, OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_DEMO } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  EXCEL,
  familyFilesApi,
  FILES_PATH,
  HALDI,
  INVOICE,
  LINK_PATH,
  MENU,
  OUR_LIST,
  PROGRAMME_LINK,
  type FilesShown,
} from "./family-files.fixtures";

/* A family's files, and its programme to keep (CP-38, Portal-Files, App-Documents, D-339). */

jest.mock("@ampm/ui", () => ({ ...jest.requireActual("@ampm/ui"), pickFile: jest.fn() }));
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function show(shown: FilesShown = {}) {
  const api = familyFilesApi(shown);
  await renderWithApi(<WeddingScreen section="files" />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const onTheirs = (change: object) => ({
  "GET /projects/weddings": () =>
    jsonResponse({ data: { items: [{ ...OWN_WEDDING, ...change }] } }),
});

let openURL: jest.SpyInstance;
beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  jest.mocked(pickFile).mockReset();
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
});
afterEach(() => openURL.mockRestore());

describe("their files", () => {
  it.each([390, 1280])("say what each is and open by a link of its own, at %i", async (width) => {
    mockWindow.width = width;
    const { sent } = await show();
    const invoice = within(await screen.findByTestId(`family-file-${INVOICE.id}`));
    expect(invoice.getByText(/^₹12,50,000, due 4 January/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your files" })).toBeOnTheScreen();
    expect(
      await screen.findByText("Only you, Vikram Malhotra and AMPM can open these."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: /^Open Tasting menu\. Food menu/ }));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`http://api.test${LINK_PATH}`));
    expect(sent.map(({ path }) => path)).toEqual([`${FILES_PATH}/${MENU.id}/link`]);
  });

  it("say so while one is opening, and are downloaded where a browser can't show them", async () => {
    await show({ extra: { [`POST ${FILES_PATH}/${MENU.id}/link`]: () => new Promise(() => {}) } });
    const menu = await screen.findByTestId(`family-file-${MENU.id}`);
    expect(within(menu).getByText("20 December")).toBeOnTheScreen();
    await fireEvent.press(menu);
    expect(await within(menu).findByText("Opening…")).toBeOnTheScreen();
    expect(screen.getAllByText("Opening…")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Download Our side\./ })).toBeOnTheScreen();
  });

  it("narrow to one shelf", async () => {
    await show();
    await press("files-view-plans");
    expect(screen.getByText(MENU.title)).toBeOnTheScreen();
    expect(screen.queryByText(OUR_LIST.title)).toBeNull();
  });

  it("say what will be here before the first, and offer another try when they don't load", async () => {
    await show({ files: [] });
    expect(await screen.findByText(/^Your files show here once/)).toBeOnTheScreen();
    await screen.unmount();
    await show({ extra: { [`GET ${FILES_PATH}`]: () => failure("internal", 500) } });
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });
});

describe("a file of their own", () => {
  it("goes to AMPM with what it is and its name", async () => {
    const { sent } = await show();
    const file = new Blob(["PK"]);
    const list = { file, mimeType: EXCEL, sizeBytes: 3, name: "our_side.xlsx" };
    jest.mocked(pickFile).mockResolvedValueOnce(list);
    await press("file-add");
    expect(await screen.findByText(/^Please keep passports/)).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Food menu" })).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "Guest list" }));
    await press("send-file-choose");
    expect(await screen.findByDisplayValue("Our side")).toBeOnTheScreen();
    await press("send-file-submit");
    expect(await screen.findByText("AMPM has Our side")).toBeOnTheScreen();
    const query = { type: "guest_list", title: "Our side" };
    expect(sent).toEqual([{ path: FILES_PATH, query, body: file }]);
  });

  it.each([
    ["the sample wedding a demo looks around", { me: onWedding(ME_DEMO) }],
    ["a wedding on hold", { extra: onTheirs({ status: "on_hold" }) }],
    ["one that is over", { extra: onTheirs({ status: "closed" }) }],
  ])("is not asked for on %s", async (_which, shown) => {
    await show(shown);
    expect(await screen.findByTestId(`family-file-${MENU.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("file-add")).toBeNull();
  });
});

describe("their programme to keep (AC-20.5)", () => {
  it("is made when it is asked for, whole or of one function", async () => {
    const { sent } = await show();
    await press("programme-pdf-all");
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
    await press(`programme-calendar-${HALDI.id}`);
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(2));
    expect(sent.map(({ path, body }) => [path, body])).toEqual([
      [PROGRAMME_LINK, { as: "pdf", functionId: null }],
      [PROGRAMME_LINK, { as: "calendar", functionId: HALDI.id }],
    ]);
  });

  it("has a PDF of a function only once its timings are shared", async () => {
    await show();
    expect(await screen.findByTestId(`programme-pdf-${SANGEET.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`programme-pdf-${HALDI.id}`)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Calendar: Haldi, for your calendar" }),
    ).toBeOnTheScreen();
  });

  it("isn't here while no function stands", async () => {
    await show({ functions: [{ ...SANGEET, status: "cancelled" }] });
    expect(await screen.findByTestId(`family-file-${MENU.id}`)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("programme-files-loading")).toBeNull());
    expect(screen.queryByTestId("programme-files")).toBeNull();
  });
});
