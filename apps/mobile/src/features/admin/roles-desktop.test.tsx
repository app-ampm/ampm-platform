import type * as ReactModule from "react";

import type * as Address from "../../test/address";
import { startAt } from "../../test/address";
import { act, fireEvent, screen, within } from "../../test/render";
import { RolesScreen } from "./roles-screen";
import {
  capabilityViewFixture,
  ok,
  renderWithApi,
  roleViewFixture,
  routedFetch,
} from "./admin.test-utils";

jest.mock("expo-router", () => {
  const { goTo, useAddressParams } = jest.requireActual<typeof Address>("../../test/address");
  return {
    useLocalSearchParams: useAddressParams,
    useRouter: () => ({ dismissTo: goTo, replace: jest.fn(), push: goTo }),
  };
});

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain width mock would let the React Compiler skip the
 * re-render and pass falsely).
 */
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

/** Resizes the window, telling every component that reads it (a tablet turning, a window resized). */
async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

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

const planner = roleViewFixture({
  roleKey: "project_manager",
  name: "Wedding Project Manager",
  capabilities: [
    capabilityViewFixture({
      id: "projects.wedding_projects.read:assigned",
      module: "projects",
      resource: "wedding_projects",
    }),
    capabilityViewFixture({
      id: "vendors.vendor_proposals_internal_cost.read:all",
      module: "vendors",
      resource: "vendor_proposals_internal_cost",
      scope: "all",
    }),
  ],
});

async function renderRoles(): Promise<void> {
  await renderWithApi(
    <RolesScreen />,
    routedFetch({ "/admin/roles/assignable": () => ok([planner, custom]) }),
  );
}

async function pickConfigEditor(): Promise<void> {
  await fireEvent.press(await screen.findByLabelText(/Config editor, made by your team/));
}

/** The role's own page is open. */
const isRoleOpen = (): boolean => screen.queryByTestId("role-page") !== null;

beforeEach(async () => {
  await startAt();
  mockWindow.width = 1440;
});

describe("RolesScreen from 1280", () => {
  it("sets every role against the eight things people ask about, with a key under it", async () => {
    await renderRoles();
    const table = await screen.findByTestId("roles-table");
    for (const header of [
      "Role",
      "Leads",
      "Hotels",
      "Weddings",
      "Guests",
      "Vendors",
      "Money",
      "Hotel cost",
      "Vendor cost",
    ]) {
      expect(within(table).getByText(header)).toBeOnTheScreen();
    }
    const row = within(within(table).getByLabelText(/^Wedding Project Manager,/));
    expect(row.getByText("Theirs")).toBeOnTheScreen();
    // What we pay is a plain yes, and a dash is read as no.
    expect(row.getByText("Yes")).toBeOnTheScreen();
    expect(row.getAllByLabelText("No")).toHaveLength(6);
    expect(screen.getByTestId("roles-legend")).toBeOnTheScreen();
  });

  it("opens a role on its own page from its row, and goes back to all of them", async () => {
    await renderRoles();
    await pickConfigEditor();
    expect(isRoleOpen()).toBe(true);
    expect(screen.getByTestId("role-manage-edit")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Roles" }));
    expect(isRoleOpen()).toBe(false);
    expect(screen.getByTestId("roles-table")).toBeOnTheScreen();
  });

  it("keeps the one Add a role in the header", async () => {
    await renderRoles();
    await screen.findByLabelText(/Config editor, made by your team/);
    expect(screen.getAllByTestId("role-new")).toHaveLength(1);
  });
});

describe("RolesScreen below 1280", () => {
  it("reads each role in words instead of the table", async () => {
    mockWindow.width = 1024;
    await renderRoles();
    expect(await screen.findByText("Reads: vendor cost. Theirs: weddings.")).toBeOnTheScreen();
    expect(screen.getByText("None of the eight main areas")).toBeOnTheScreen();
    expect(screen.queryByTestId("roles-legend")).toBeNull();
  });

  it("keeps the picked role open when the window changes size", async () => {
    await renderRoles();
    await pickConfigEditor();
    await resizeTo(390);
    expect(isRoleOpen()).toBe(true);
    await resizeTo(1440);
    expect(screen.getByRole("header", { name: "Config editor" })).toBeOnTheScreen();
  });
});
