import type { ClientMenuDetail } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { familyMenusHref } from "../own-weddings/own-wedding.format";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingMenuScreen } from "../portal/wedding-menu-screen";
import {
  answeredMenu,
  BRUNCH,
  CALLED_OFF,
  DINNER,
  familyMenusApi,
  menuPath,
  type MenusShown,
} from "./family-menus.fixtures";

/* One menu of a family's: its dishes, what changed, its versions and their answer (CP-34, AC-09.1, AC-11.1). */

const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

if (!DINNER.approval) throw new Error("The dinner waits for them");
const DECISION = `/approvals/${DINNER.approval.id}/decision`;

/** Opens one as a message about it does: by its own id, without the wedding. */
async function show(menu: ClientMenuDetail, shown: MenusShown = {}) {
  const api = familyMenusApi({ menus: [menu], ...shown });
  await renderWithApi(<WeddingMenuScreen menuId={menu.id} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const standing = () => within(screen.getByTestId("menu-standing"));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockReplace.mockClear();
});

describe("what is served", () => {
  it.each([390, 800, 1440])("is read dish by dish, changes marked, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(DINNER);
    expect(await screen.findByRole("header", { name: "Sangeet dinner" })).toBeOnTheScreen();
    expect(screen.getByText("Saturday 13 February")).toBeOnTheScreen();
    expect(
      screen.getByText(/^Version 2, from Ritu\. Please answer by 29.December/),
    ).toBeOnTheScreen();
    expect(standing().getByText(/^By 29.December$/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Changed since version 1" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Taken out: Jalebi")).toBeOnTheScreen();
    expect(screen.getByText("The kadhi without onion.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "To start" })).toBeOnTheScreen();
    const dinner = within(screen.getByTestId("course-1"));
    expect(dinner.getByText("No onion or garlic. Jain")).toBeOnTheScreen();
    expect(dinner.getAllByText(/^(New|Changed)$/)).toHaveLength(1);
    expect(screen.getAllByText("New")).toHaveLength(2);
    expect(screen.getByText(/236 coming so far/)).toBeOnTheScreen();
  });

  it("goes back to the version before it, only to read", async () => {
    await show(DINNER);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Version 1, Kabir answered/ }));
    expect(await screen.findByText("Jalebi")).toBeOnTheScreen();
    expect(screen.queryByText("New")).toBeNull();
    expect(screen.queryByText(/^Changed since/)).toBeNull();
    expect(screen.getByLabelText("On it: 6 dishes")).toBeOnTheScreen();
    expect(
      screen.getByText(/^Kabir answered on 12.December: “No onion, please”$/),
    ).toBeOnTheScreen();
    expect(standing().getByText("Earlier version")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-accept")).toBeNull();
  });

  it("says nothing of who comes until AMPM shows it", async () => {
    await show({ ...DINNER, coming: null });
    expect(await screen.findByTestId("menu-side")).toBeOnTheScreen();
    expect(screen.queryByText(/coming so far/)).toBeNull();
  });

  it("stays to read once its function is called off, and asks nothing", async () => {
    mockWindow.width = 1440;
    await show(CALLED_OFF);
    expect(await screen.findByTestId("course-0")).toBeOnTheScreen();
    expect(standing().getByText("Called off")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-accept")).toBeNull();
  });

  it("isn't here when it isn't, with the way to the others", async () => {
    await show(DINNER, {
      extra: { [`GET ${menuPath(DINNER)}`]: () => failure("not_found", 404) },
    });
    expect(await screen.findByText("This menu isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See your menus" }));
    expect(mockReplace).toHaveBeenCalledWith(familyMenusHref(OWN_WEDDING.id));
  });

  it("offers another try when it doesn't load", async () => {
    await show(DINNER, {
      extra: { [`GET ${menuPath(DINNER)}`]: () => failure("internal", 500) },
    });
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});

describe("their answer (AC-09.1)", () => {
  it.each([390, 1440])("is one yes to every dish, said twice, at %i wide", async (width) => {
    mockWindow.width = width;
    const { sent } = await show(DINNER);
    await fireEvent.press(await screen.findByRole("button", { name: "Approve this menu" }));
    expect(await screen.findByText(/^That settles every dish on it\./)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("menu-yes-confirm");
    expect(await screen.findByText("You said yes. It’s settled.")).toBeOnTheScreen();
    expect(sent).toEqual([{ path: DECISION, body: { decision: "approved" } }]);
  });

  it("can be what to change, in their words", async () => {
    const { sent } = await show(DINNER);
    await press("menu-changes");
    const comment = "One more sweet for the children";
    await fireEvent.changeText(await screen.findByTestId("menu-changes-note"), comment);
    await press("menu-changes-sheet-confirm");
    const body = { decision: "revision_requested", comment };
    await waitFor(() => expect(sent).toEqual([{ path: DECISION, body }]));
  });

  it("settles it, and keeps who said so", async () => {
    await show(BRUNCH);
    const settled = within(await screen.findByTestId("settled"));
    expect(settled.getByText(/^Kabir/)).toBeOnTheScreen();
    expect(standing().getByText("Approved 21 December")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-accept")).toBeNull();
  });

  it("is what they asked for while the next is written, which is never said to be started", async () => {
    await show(answeredMenu(DINNER, "revision_requested", "Less chilli"));
    expect(await screen.findByTestId("version-answer")).toHaveTextContent(
      /^Kabir asked for changes on 21.December: “Less chilli”$/,
    );
    expect(standing().getByText("Changes asked 21 December")).toBeOnTheScreen();
  });

  it("isn't asked for while the wedding is on hold, which it says", async () => {
    const held = { ...OWN_WEDDING, status: "on_hold", holdMessage: null } as const;
    const weddings = () => jsonResponse({ data: { items: [held] } });
    await show(DINNER, { extra: { "GET /projects/weddings": weddings } });
    expect(await screen.findByTestId("wedding-stop")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-accept")).toBeNull();
  });
});
