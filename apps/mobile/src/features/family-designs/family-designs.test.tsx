import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { familyDesignHref } from "../own-weddings/own-wedding.format";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import {
  COLOURS,
  DESIGNS_PATH,
  familyDesignsApi,
  MANDAP,
  STAGE,
  type DesignsShown,
} from "./family-designs.fixtures";

/* What AMPM designed for a family, at a desk and on a phone (CP-28, D-337). */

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

const show = (shown: DesignsShown = {}) =>
  renderWithApi(<WeddingScreen section="designs" />, familyDesignsApi(shown).fetch);

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("the designs of a wedding (CP-28)", () => {
  it.each([390, 1280])("each have a card that opens them, at %i wide", async (width) => {
    mockWindow.width = width;
    await show();
    expect(await screen.findByRole("header", { name: "Designs" })).toBeOnTheScreen();
    const line = /^One to decide, one being changed and one settled\. Nothing is made/;
    expect(await screen.findByText(line)).toBeOnTheScreen();
    const stage = within(screen.getByTestId(`family-design-${STAGE.id}`));
    expect(stage.getByText("Version 3, for Sangeet")).toBeOnTheScreen();
    expect(stage.getByText(/^By 29.December$/)).toBeOnTheScreen();
    const colours = within(screen.getByTestId(`family-design-${COLOURS.id}`));
    expect(colours.getByText("Approved 21 December")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Designs" })).toBeSelected();
    await fireEvent.press(screen.getByTestId(`family-design-${MANDAP.id}`));
    expect(mockPush).toHaveBeenCalledWith(familyDesignHref(OWN_WEDDING.id, MANDAP.id));
  });

  it("are looked through by function once there are many", async () => {
    const tent = { ...STAGE, id: MANDAP.id.replace(/.$/, "9"), title: "Tent" };
    await show({ designs: [STAGE, MANDAP, tent, COLOURS] });
    expect(await screen.findByRole("radio", { name: "Everything" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "The whole wedding" }));
    expect(screen.getByTestId(`family-design-${COLOURS.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`family-design-${STAGE.id}`)).toBeNull();
  });

  it("say what will be here before the first is shared", async () => {
    await show({ designs: [] });
    expect(await screen.findByText(/^Your designs show here once/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Designs" })).toBeOnTheScreen();
  });

  it("offer another try when they don't load", async () => {
    await show({ extra: { [`GET ${DESIGNS_PATH}`]: () => failure("internal", 500) } });
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});
