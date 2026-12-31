import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { familyMenuHref } from "../own-weddings/own-wedding.format";
import { onWedding, OWN_WEDDING, SANGEET_DETAIL } from "../own-weddings/own-weddings.fixtures";
import { FamilyFunctionScreen } from "../own-weddings/family-function-screen";
import { withGuests } from "../family-guests/family-guests.fixtures";
import { jsonResponse, ME_DEMO, ME_SUBSCRIBER } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  BRUNCH,
  CALLED_OFF,
  DINNER,
  EVERY_MENU,
  familyMenusApi,
  MENUS_PATH,
  type MenusShown,
} from "./family-menus.fixtures";

/* What is served at a family's wedding, on its Menus tab and on each function's page (CP-34, D-380). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

async function show(shown: MenusShown = {}, section: "menus" | "programme" = "menus") {
  const api = familyMenusApi(shown);
  await renderWithApi(<WeddingScreen section={section} />, api.fetch);
  return api;
}

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

it.each([390, 1280])("has a card for each at %i wide, which opens it", async (width) => {
  mockWindow.width = width;
  await show();
  expect(await screen.findByRole("header", { name: "Menus" })).toBeOnTheScreen();
  expect(await screen.findByText(/^One to decide and one settled\. Read every/)).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Menus" })).toBeSelected();
  const dinner = within(screen.getByTestId(`family-menu-${DINNER.id}`));
  expect(dinner.getByText("Sangeet, Saturday 13 February")).toBeOnTheScreen();
  expect(dinner.getByText("7 dishes")).toBeOnTheScreen();
  expect(dinner.getByText(/^By 29.December$/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId(`family-menu-${BRUNCH.id}`));
  expect(mockPush).toHaveBeenCalledWith(familyMenuHref(OWN_WEDDING.id, BRUNCH.id));
});

it("says of one whose function is off that it is, and that nothing waits", async () => {
  await show({ menus: [...EVERY_MENU, CALLED_OFF] });
  const off = within(await screen.findByTestId(`family-menu-${CALLED_OFF.id}`));
  expect(off.getByText("Called off")).toBeOnTheScreen();
  expect(off.queryByText(/^By/)).toBeNull();
});

it("says what will be here before the first is shared", async () => {
  await show({ menus: [] });
  expect(await screen.findByText(/^Your menus show here once/)).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Menus" })).toBeOnTheScreen();
});

it("offers another try when they don't load", async () => {
  await show({ extra: { [`GET ${MENUS_PATH}`]: () => failure("internal", 500) } });
  expect(await screen.findByText("Try again")).toBeOnTheScreen();
});

describe("whether there are any", () => {
  it("has no tab, and asks for nothing, while AMPM has the guests switched off", async () => {
    const menus = jest.fn(() => jsonResponse({ data: { items: [] } }));
    await show({ me: onWedding(ME_SUBSCRIBER), extra: { [`GET ${MENUS_PATH}`]: menus } });
    expect(await screen.findByText(/^Your menus show here once/)).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: "Menus" })).toBeNull();
    expect(menus).not.toHaveBeenCalled();
  });

  it("has them on a demo's sample wedding too", async () => {
    await show({ me: withGuests(ME_DEMO) }, "programme");
    expect(await screen.findByRole("tab", { name: "Menus" })).toBeOnTheScreen();
  });
});

it.each([390, 1280])("stands on the function's own page at %i wide", async (width) => {
  mockWindow.width = width;
  const fn = `GET /projects/weddings/${OWN_WEDDING.id}/functions/${SANGEET_DETAIL.id}`;
  const designs = `GET /projects/weddings/${OWN_WEDDING.id}/designs`;
  const { fetch } = familyMenusApi({
    extra: {
      [fn]: () => jsonResponse({ data: SANGEET_DETAIL }),
      [designs]: () => jsonResponse({ data: { items: [] } }),
    },
  });
  await renderWithApi(
    <FamilyFunctionScreen projectId={OWN_WEDDING.id} functionId={SANGEET_DETAIL.id} />,
    fetch,
  );
  const menus = within(await screen.findByTestId("function-menus"));
  expect(menus.getByText("Sangeet dinner")).toBeOnTheScreen();
  expect(menus.queryByText("Haldi brunch")).toBeNull();
});
