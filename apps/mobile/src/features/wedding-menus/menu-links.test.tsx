import type { StaffApproval } from "@ampm/core";

import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  answered,
  trackerApi,
  VENDOR_PRICE,
} from "../wedding-approvals/wedding-approvals.test-utils";
import { FunctionScreen } from "../wedding-functions/function-screen";
import { BRUNCH, functionRoutes, SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import { DESIGNS } from "../wedding-designs/wedding-designs.test-utils";
import { WEDDING_VENDORS } from "../wedding-vendors/wedding-vendors.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import { priyasMe, renderWithApi, TODAY, WEDDING_ID } from "../weddings/weddings.test-utils";
import {
  AWAY,
  DRAFTED,
  leadMe,
  menusApi,
  NEW_ID,
  NOT_WRITTEN,
  teamMe,
  WITH_FAMILY,
} from "./wedding-menus.test-utils";

/* The ways to a menu: its tab, its function's page, and what the family was asked (TW-43, D-379). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = (menuId: string) => ({
  pathname: "/weddings/[projectId]/menus/[menuId]",
  params: { projectId: WEDDING_ID, menuId },
});
const ASKED: StaffApproval = {
  ...VENDOR_PRICE,
  recordType: "menu_version",
  title: WITH_FAMILY.title,
  amount: null,
  opens: { entityType: "menu", entityId: WITH_FAMILY.id },
  answers: [answered({ decision: "revision_requested", comment: "Less chilli" })],
};

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

it("has a tab of its own on the wedding, once the guests are switched on", async () => {
  const page = <WeddingScreen projectId={WEDDING_ID} section="menus" />;
  const view = await renderWithApi(page, menusApi(leadMe()).fetch);
  expect(await screen.findByTestId(`menu-${WITH_FAMILY.id}`)).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Menus" })).toBeSelected();
  await view.unmount();
  const overview = <WeddingScreen projectId={WEDDING_ID} />;
  await renderWithApi(overview, menusApi(priyasMe()).fetch);
  expect(await screen.findByRole("tab", { name: "Invitations" })).toBeOnTheScreen();
  expect(screen.queryByRole("tab", { name: "Menus" })).toBeNull();
});

it("opens from what was asked, there and where they asked for changes", async () => {
  const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;
  await renderWithApi(page, trackerApi(leadMe(), [ASKED]).fetch);
  const changes = within(await screen.findByTestId("changes-asked"));
  await fireEvent.press(changes.getByRole("link", { name: "Add version 2" }));
  const said = within(screen.getByTestId("approvals-answered"));
  await fireEvent.press(said.getByText(new RegExp(`^${WITH_FAMILY.title}, version`)));
  const open = await screen.findByTestId("approval-open-record");
  expect(open).toHaveTextContent("Open the menu");
  await fireEvent.press(open);
  expect(mockPush.mock.calls).toEqual([[pageOf(WITH_FAMILY.id)], [pageOf(WITH_FAMILY.id)]]);
});

describe("a function’s own page", () => {
  const routes = {
    ...functionRoutes(),
    [WEDDING_VENDORS]: () => ok({ items: [], approvers: [] }),
    [DESIGNS]: () => ok({ items: [] }),
  };
  const MENUS_OF_IT = [DRAFTED, NOT_WRITTEN, WITH_FAMILY, { ...AWAY, function: DRAFTED.function }];
  const page = (functionId: string) => (
    <FunctionScreen projectId={WEDDING_ID} functionId={functionId} />
  );

  it("has the menus for it, and none of another’s or put away", async () => {
    const api = menusApi(leadMe(), MENUS_OF_IT, routes);
    await renderWithApi(page(SANGEET.id), api.fetch);
    const panel = within(await screen.findByTestId("on-this-function"));
    const names = panel.getAllByRole("link").map((row) => row.props.accessibilityLabel as string);
    expect(names).toEqual([
      "Sangeet dinner, 6 dishes, Only the team sees it",
      "Late snacks, Menu, Only the team sees it",
    ]);
    await fireEvent.press(panel.getByText("Sangeet dinner"));
    expect(mockPush).toHaveBeenLastCalledWith(pageOf(DRAFTED.id));
  });

  it("adds one for it, and goes on to it", async () => {
    const api = menusApi(leadMe(), [], routes);
    await renderWithApi(page(SANGEET.id), api.fetch);
    expect(await screen.findByText("No vendor, design or menu is for it yet.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Add a menu for Sangeet" }));
    await fireEvent.changeText(await screen.findByTestId("menu-title"), "Sangeet dinner");
    await fireEvent.press(screen.getByTestId("menu-submit"));
    expect(await screen.findByText("Sangeet dinner is on this wedding")).toBeOnTheScreen();
    expect(mockPush).toHaveBeenLastCalledWith(pageOf(NEW_ID));
    const post = api.sent.find(({ method }) => method === "POST");
    expect(post?.body).toMatchObject({ functionId: SANGEET.id });
  });

  it("says nothing of menus where there are none to read or to add", async () => {
    for (const [me, fn] of [
      [teamMe("RG"), SANGEET],
      [leadMe(), BRUNCH],
      [priyasMe(), SANGEET],
    ] as const) {
      const api = menusApi(me, [], routes);
      const view = await renderWithApi(page(fn.id), api.fetch);
      expect(await screen.findByRole("header", { name: fn.name })).toBeOnTheScreen();
      expect(screen.queryByTestId("function-menu-add")).toBeNull();
      await view.unmount();
    }
  });
});
