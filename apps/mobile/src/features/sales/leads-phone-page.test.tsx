import type { ReactNode } from "react";
import { Linking } from "react-native";

import { fireEvent, screen, within } from "../../test/render";
import { FRESH, openLeads, shown, type Opened } from "./leads-page.test-utils";

/* The leads on a phone in the team's new look (D-358): whom to call, how far everyone is, everyone else. */

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

const open = (opened: Opened = {}) => openLeads({ window: "phone", ...opened });

beforeEach(() => Object.values(mockRouter).forEach((move) => move.mockClear()));

it("has whom to call, how far everyone is and everyone else", async () => {
  await open();
  const first = within(await screen.findByTestId("leads-call-first"));
  expect(first.getByText("Call these first")).toBeOnTheScreen();
  expect(shown(first, "link")).toEqual(["Kabir Shah", "Rohit Malhotra"]);
  const rest = within(screen.getByTestId("leads-rest"));
  expect(rest.getByText("Everyone else")).toBeOnTheScreen();
  expect(shown(rest, "link")).toEqual(["Meera Iyer"]);
  expect(screen.getByRole("button", { name: "Demo offered, 1 lead" })).toBeOnTheScreen();
  expect(screen.queryByTestId("leads-stage-follow_up")).toBeNull();
});

it("doesn't speak of calls when none is due", async () => {
  await open({ leads: [FRESH] });
  expect(await screen.findByText("Look at these first")).toBeOnTheScreen();
  expect(screen.queryByTestId("leads-rest")).toBeNull();
});

it("rings a lead from its row", async () => {
  const ring = jest.spyOn(Linking, "openURL").mockResolvedValue();
  await open();
  await fireEvent.press(await screen.findByRole("button", { name: "Call Rohit Malhotra" }));
  expect(ring).toHaveBeenCalledWith("tel:+919911023344");
  expect(mockRouter.push).not.toHaveBeenCalled();
  ring.mockRestore();
});

it("puts a pressed stage in the address, and takes it out again", async () => {
  await open();
  await fireEvent.press(await screen.findByTestId("leads-stage-contacted"));
  expect(mockRouter.setParams).toHaveBeenLastCalledWith({ status: "contacted" });
});

it("has a stage's leads in place of whom to call", async () => {
  await open({ status: "contacted" });
  const rest = within(await screen.findByTestId("leads-rest"));
  expect(shown(rest, "link")).toEqual(["Meera Iyer"]);
  expect(rest.getByRole("button", { name: "Call Meera Iyer" })).toBeOnTheScreen();
  expect(screen.queryByTestId("leads-call-first")).toBeNull();
  await fireEvent.press(screen.getByTestId("leads-stage-contacted"));
  expect(mockRouter.setParams).toHaveBeenLastCalledWith({ status: undefined });
  await fireEvent.press(rest.getByRole("button", { name: "Show everyone" }));
  expect(mockRouter.setParams).toHaveBeenLastCalledWith({ status: undefined });
});

it("keeps the stages in sight when nobody is at the one of the address", async () => {
  await open({ status: "follow_up" });
  expect(await screen.findByText("Nobody is at this stage.")).toBeOnTheScreen();
  expect(screen.getByTestId("leads-stage-contacted")).toBeOnTheScreen();
});

it("has who looks after them and picking behind the filters", async () => {
  await open();
  await fireEvent.press(await screen.findByRole("button", { name: "Filters" }));
  expect(screen.getByTestId("leads-filter-owner")).toBeOnTheScreen();
  expect(screen.queryByTestId("leads-closed-filter")).toBeNull();
  await fireEvent.press(await screen.findByRole("button", { name: "Pick several leads" }));
  expect(await screen.findByTestId("leads-list")).toBeOnTheScreen();
});
