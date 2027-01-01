import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { PHERAS, SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingMenus } from "./wedding-menus";
import {
  AGREED,
  AWAY,
  CATERER,
  DRAFTED,
  leadMe,
  LINE,
  listed,
  MENUS,
  menusApi,
  NEW_ID,
  NOT_WRITTEN,
  teamMe,
  WITH_FAMILY,
} from "./wedding-menus.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingMenus wedding={weddingFixture()} />;
const card = ({ id }: { readonly id: string }) => within(screen.getByTestId(`menu-${id}`));
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};
const hrefOf = (menuId: string) => ({
  pathname: "/weddings/[projectId]/menus/[menuId]",
  params: { projectId: WEDDING_ID, menuId },
});

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Menus tab (TW-35, D-379)", () => {
  it.each([1440, 390])("shows where each stands, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, menusApi(leadMe()).fetch);
    expect(
      await screen.findByText(/\. 4 menus, 1 with the family, 1 they said yes to$/),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Menus" })).toBeOnTheScreen();
    for (const text of ["Wedding dinner", "With the family", "7 dishes, 251 coming"]) {
      expect(card(WITH_FAMILY).getByText(text)).toBeOnTheScreen();
    }
    expect(card(AGREED).getByText("Approved 4 Nov")).toBeOnTheScreen();
    expect(card(DRAFTED).getByText("Sangeet, Saturday 13 February")).toBeOnTheScreen();
    expect(card(NOT_WRITTEN).getByText("Nobody has written it yet.")).toBeOnTheScreen();
  });

  it("opens one from its panel", async () => {
    await renderWithApi(page, menusApi(leadMe()).fetch);
    await press(`menu-${AGREED.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(hrefOf(AGREED.id));
  });

  it("keeps those put away out of the way until they are asked for", async () => {
    await renderWithApi(page, menusApi(leadMe()).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "One put away" }));
    expect(card(AWAY).getByText("Put away")).toBeOnTheScreen();
  });

  it("asks for the first one when there are none", async () => {
    await renderWithApi(page, menusApi(leadMe(), []).fetch);
    expect(await screen.findByText("No menus yet")).toBeOnTheScreen();
    // One gold button: the page's own is left to the empty page.
    expect(screen.queryByTestId("menu-add")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Add a menu" }));
    expect(await screen.findByTestId("menu-title")).toBeOnTheScreen();
  });

  it("only reads for a team that writes none", async () => {
    await renderWithApi(page, menusApi(teamMe("RG"), []).fetch);
    expect(await screen.findByText("They show here once somebody adds one.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add a menu" })).toBeNull();
  });

  it("is not there for a role without it, nor while the guests are switched off", async () => {
    const forFinance = await renderWithApi(page, menusApi(teamMe("FA")).fetch);
    expect(await screen.findByText("Menus aren’t part of your role")).toBeOnTheScreen();
    await forFinance.unmount();
    const api = menusApi(priyasMe());
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Menus aren’t part of your role")).toBeOnTheScreen();
    expect(api.sent.filter(({ path }) => path === MENUS)).toEqual([]);
  });

  it("says when it didn’t load, and tries again", async () => {
    let asked = 0;
    const api = menusApi(leadMe(), [], {
      [MENUS]: () => {
        asked += 1;
        return failure("internal_error", 500);
      },
    });
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(asked).toBeGreaterThan(1));
  });
});

describe("adding a menu", () => {
  it("asks for its name and its function first", async () => {
    const api = menusApi(leadMe());
    await renderWithApi(page, api.fetch);
    await press("menu-add");
    await press("menu-submit");
    expect(await screen.findByText("Give it a name")).toBeOnTheScreen();
    expect(screen.getByText("Choose the function it is for")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("sends all of it, and opens the menu to go on with", async () => {
    const api = menusApi(leadMe());
    await renderWithApi(page, api.fetch);
    await press("menu-add");
    await type("menu-title", " Wedding dinner ");
    await press("menu-function");
    // One that was called off is no longer offered.
    expect(screen.queryByRole("radio", { name: "Farewell brunch" })).toBeNull();
    await fireEvent.press(await screen.findByRole("radio", { name: "Pheras" }));
    await choose("menu-style", "Live counters");
    await choose("menu-cook", `${CATERER.vendor.name}, ${CATERER.category.name}`);
    await type("menu-plate", "3,400");
    await choose("menu-line", LINE.title);
    await press("menu-submit");
    expect(await screen.findByText("Wedding dinner is on this wedding")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: MENUS,
        body: {
          title: "Wedding dinner",
          functionId: PHERAS.id,
          serviceStyle: "live_counters",
          catererId: CATERER.id,
          platePrice: { minor: 340_000, currency: "INR" },
          budgetLineId: LINE.id,
        },
      }),
    ]);
    expect(mockPush).toHaveBeenLastCalledWith(hrefOf(NEW_ID));
  });

  it("shows the server’s word under the field it is about, until that changes", async () => {
    const said = "That vendor isn’t on this wedding any more. Choose another.";
    const refused = failure("validation_failed", 422, "Check the menu", [
      { path: "catererId", message: said },
    ]);
    const api = menusApi(leadMe(), [DRAFTED], {
      [MENUS]: (init) => (init?.method === "POST" ? refused : ok({ items: [listed(DRAFTED)] })),
    });
    await renderWithApi(page, api.fetch);
    await press("menu-add");
    await type("menu-title", "Sangeet dinner");
    await choose("menu-function", SANGEET.name);
    await press("menu-submit");
    expect(await screen.findByText(said)).toBeOnTheScreen();
    await type("menu-title", "Sangeet supper");
    expect(screen.queryByText(said)).toBeNull();
  });
});
