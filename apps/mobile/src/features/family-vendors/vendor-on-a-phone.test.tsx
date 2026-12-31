import type { ClientVendorOption } from "@ampm/core";
import { Text } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { jsonResponse } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingVendorScreen } from "../portal/wedding-vendor-screen";
import {
  familyVendorsApi,
  LUMEN,
  MARIGOLD,
  ownPath,
  type VendorsShown,
} from "./family-vendors.fixtures";

/* One vendor's page on a phone: what opens it, and the answers at its foot (AmVendorOffer). */

const mockBack = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: () => mockBack(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockBack.mockClear();
});

const MENU = <Text>The menu</Text>;
const open = async (option: ClientVendorOption, extra: VendorsShown["extra"] = {}) => {
  const api = familyVendorsApi({ options: [option], extra });
  await renderWithApi(<WeddingVendorScreen optionId={option.id} tabBar={MENU} />, api.fetch);
  await screen.findByTestId("vendor-gets");
};

it("has the answers in place of the menu while one is asked for, with what they do on the card", async () => {
  await open(LUMEN);
  expect(screen.getByTestId("vendor-price-accept")).toBeOnTheScreen();
  expect(screen.queryByText("The menu")).toBeNull();
  const card = within(screen.getByTestId("vendor-price"));
  expect(card.getByText(/^Please answer by 29.December\. Your yes locks/)).toBeOnTheScreen();
  expect(card.queryByTestId("vendor-price-accept")).toBeNull();
});

it("has the menu once there is nothing to answer, and at every other width", async () => {
  await open(MARIGOLD);
  expect(screen.getByText("The menu")).toBeOnTheScreen();
  await screen.unmount();
  mockWindow.width = 800;
  await open(LUMEN);
  const card = within(screen.getByTestId("vendor-price"));
  expect(card.getByTestId("vendor-price-accept")).toBeOnTheScreen();
  expect(screen.getByText("The menu")).toBeOnTheScreen();
});

it("opens on their picture where they have one, with the way back over it", async () => {
  const vendor = { ...LUMEN.vendor, coverUrl: "https://files.test/1-small.jpg" };
  const picture = {
    id: LUMEN.id,
    kind: "image",
    caption: "A quiet moment",
    purpose: null,
    subjectId: null,
    thumbnailUrl: "https://files.test/1-small.jpg",
    mediumUrl: "https://files.test/1-medium.jpg",
    webUrl: "https://files.test/1.jpg",
  };
  const work = () => jsonResponse({ data: { gallery: [picture], videos: [] } });
  await open({ ...LUMEN, vendor }, { [`GET ${ownPath(LUMEN)}/work`]: work });
  const hero = within(screen.getByTestId("vendor-hero"));
  expect(hero.getByRole("header", { name: "Lumen and Lace" })).toBeOnTheScreen();
  expect(hero.getByLabelText("Work by Lumen and Lace")).toBeOnTheScreen();
  // The only picture of their work is the one at the top, so it is not shown again under it.
  await waitFor(() => expect(screen.queryByTestId("vendor-work-loading")).toBeNull());
  expect(screen.queryByTestId("vendor-work")).toBeNull();
  await fireEvent.press(hero.getByRole("button", { name: "All vendors" }));
  expect(mockBack).toHaveBeenCalledTimes(1);
});
