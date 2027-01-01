import { Linking } from "react-native";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  priyasMe,
  renderWithApi,
  TODAY,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingFiles } from "./wedding-files";
import {
  EVERY,
  FILES,
  filesApi,
  HOTEL_CONTRACT,
  INVOICE,
  LINK_PATH,
  NEWER_SEATING,
  SHARED_MENU,
  TEAM_ONLY_PLAN,
} from "./wedding-files.test-utils";

/* Every file of a wedding, as its team finds it (TW-44, AFilesTeam, D-339). */

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingFiles wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

it.each([1440, 390])("shows what each is and who sees it, at %i wide", async (width) => {
  mockWindow.width = width;
  await renderWithApi(page, filesApi(priyasMe()).fetch);
  const files = within(await screen.findByTestId("files-table"));
  const contract = within(files.getByTestId(`file-${HOTEL_CONTRACT.id}`));
  expect(contract.getByText("Rooms and the Sangeet")).toBeOnTheScreen();
  expect(contract.getByText(/^Raj Niwas Palace\. 2 Nov/)).toBeOnTheScreen();
  expect(files.getByText("Contract")).toBeOnTheScreen();
  expect(files.getAllByText("Team only")).toHaveLength(2);
  expect(files.getByText("Family has version 1")).toBeOnTheScreen();
  expect(screen.getByText(/You share it with the family after/)).toBeOnTheScreen();
  expect(screen.getByText("ID papers aren’t here")).toBeOnTheScreen();
});

it("narrows to one shelf, and to what only the team sees", async () => {
  await renderWithApi(page, filesApi(priyasMe()).fetch);
  await press("files-view-invoices");
  expect(screen.getByText(INVOICE.title)).toBeOnTheScreen();
  expect(screen.queryByText(SHARED_MENU.title)).toBeNull();
  await press("files-view-team");
  expect(screen.getByText(TEAM_ONLY_PLAN.title)).toBeOnTheScreen();
  expect(screen.queryByText(INVOICE.title)).toBeNull();
});

it("opens one by a link made for that press", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const api = filesApi(priyasMe());
  await renderWithApi(page, api.fetch);
  await press(`file-${HOTEL_CONTRACT.id}-open`);
  await waitFor(() => expect(open).toHaveBeenCalledWith(`http://api.test${LINK_PATH}`));
  expect(written(api).map(({ path }) => path)).toEqual([`${FILES}/${HOTEL_CONTRACT.id}/link`]);
  open.mockRestore();
});

it("has nothing to press on one kept on a record but the way to open it", async () => {
  mockWindow.width = 390;
  await renderWithApi(page, filesApi(priyasMe(), [HOTEL_CONTRACT, SHARED_MENU]).fetch);
  expect(await screen.findByRole("button", { name: /^Tasting menu, Food menu/ })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /^Rooms and the Sangeet, / })).toBeNull();
  expect(screen.getByRole("button", { name: "Open Rooms and the Sangeet" })).toBeOnTheScreen();
});

it("lets someone else on the team add to it, and leaves the family to whoever runs it", async () => {
  mockWindow.width = 390;
  const onTheTeam = weddingsMe(["RG"], ON_IT);
  await renderWithApi(page, filesApi(onTheTeam, [NEWER_SEATING]).fetch);
  await fireEvent.press(await screen.findByRole("button", { name: /^Seating, / }));
  expect(await screen.findByTestId("file-replace")).toBeOnTheScreen();
  expect(screen.getByTestId("file-earlier")).toBeOnTheScreen();
  for (const each of ["file-share", "file-take-back", "file-remove"])
    expect(screen.queryByTestId(each)).toBeNull();
});

it("changes nothing once the wedding is over", async () => {
  const over = <WeddingFiles wedding={weddingFixture({ status: "closed" })} />;
  await renderWithApi(over, filesApi(priyasMe()).fetch);
  expect(await screen.findByText(SHARED_MENU.title)).toBeOnTheScreen();
  expect(screen.queryByTestId("file-add")).toBeNull();
});

it("says what goes here before there is anything, with the way to add it", async () => {
  await renderWithApi(page, filesApi(priyasMe(), []).fetch);
  expect(await screen.findByTestId("files-none")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Choose a file" }));
  expect(await screen.findByTestId("send-file-type")).toBeOnTheScreen();
});

it("offers another try when they don't load", async () => {
  const routes = { [FILES]: () => failure("internal", 500) };
  await renderWithApi(page, filesApi(priyasMe(), EVERY, { routes }).fetch);
  expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
});

it("isn't there for someone who isn't on the wedding", async () => {
  await renderWithApi(page, filesApi(weddingsMe(["RG"])).fetch);
  expect(await screen.findByText("Files aren’t part of your role")).toBeOnTheScreen();
});
