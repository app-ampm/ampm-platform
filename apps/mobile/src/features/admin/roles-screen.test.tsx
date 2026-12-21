import type { ReactNode } from "react";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { RolesScreen } from "./roles-screen";
import {
  capabilityViewFixture,
  failure,
  ok,
  renderWithApi,
  roleViewFixture,
  routedFetch,
  type FetchFn,
} from "./admin.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: mockReplace, push: jest.fn() }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const sales = roleViewFixture({
  id: "018f0000-0000-7000-8000-0000000006b1",
  roleKey: "sales",
  name: "Sales / Relationship Manager",
  isSystem: true,
  capabilities: [
    capabilityViewFixture({
      id: "weddings.weddings.read:assigned",
      module: "weddings",
      label: "Read — Weddings (assigned)",
    }),
  ],
});

const custom = roleViewFixture({
  id: "018f0000-0000-7000-8000-0000000006c2",
  roleKey: "custom_x",
  name: "Config editor",
  isSystem: false,
  capabilities: [
    capabilityViewFixture({
      id: "admin.configurations.update:all",
      module: "admin",
      label: "Update — Configuration",
    }),
  ],
});

const rolesFetch = (roles = [sales, custom]): FetchFn =>
  routedFetch({ "/admin/roles/assignable": () => ok(roles) });

async function renderRoles(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<RolesScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  mockReplace.mockClear();
});

describe("RolesScreen", () => {
  it("shows skeletons while roles load", async () => {
    await renderRoles(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("roles-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "What each role can open" })).toBeOnTheScreen();
  });

  it("lists the roles, and says which ones the team made", async () => {
    await renderRoles(rolesFetch());
    expect(await screen.findByText("Sales / Relationship Manager")).toBeOnTheScreen();
    expect(screen.getByText("Config editor")).toBeOnTheScreen();
    expect(screen.getAllByText("Made by your team")).toHaveLength(1);
  });

  it("opens everything a role can do, by the part of AMPM it is in, from its row", async () => {
    await renderRoles(rolesFetch());
    await fireEvent.press(
      await screen.findByLabelText("Sales / Relationship Manager, built in, 1 permission"),
    );
    const sheet = within(await screen.findByTestId("role-detail-content"));
    expect(sheet.getByText("Built in. 1 permission.")).toBeOnTheScreen();
    expect(sheet.getByRole("header", { name: "Weddings" })).toBeOnTheScreen();
    expect(sheet.getByText("See")).toBeOnTheScreen();
    expect(sheet.getByText("Only on the weddings they’re on")).toBeOnTheScreen();
  });

  it("says when there are no roles", async () => {
    await renderRoles(rolesFetch([]));
    expect(await screen.findByText("No roles yet")).toBeOnTheScreen();
  });

  it("shows the error state when the API fails", async () => {
    await renderRoles(routedFetch({ "/admin/roles/assignable": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderRoles(
      routedFetch({ "/admin/roles/assignable": () => failure("unauthenticated", 401) }),
    );
    expect(await screen.findByText("Sign in to see the roles")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});
