import type * as ReactModule from "react";

import { act, fireEvent, screen, within } from "../../test/render";
import { RolesScreen } from "./roles-screen";
import {
  capabilityViewFixture,
  ok,
  renderWithApi,
  roleViewFixture,
  routedFetch,
} from "./admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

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

/** The role's sheet is open: its content is on screen. */
const sheetOpen = (): boolean => screen.queryByTestId("role-detail-content") !== null;

beforeEach(() => {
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
    // What we pay is a plain yes, marked in gold.
    expect(row.getByText("Yes")).toBeOnTheScreen();
    expect(row.getAllByText("No")).toHaveLength(6);
    const legend = within(screen.getByTestId("roles-legend"));
    expect(legend.getByText("Sees what we pay")).toBeOnTheScreen();
  });

  it("opens a role from its row, and closes it again", async () => {
    await renderRoles();
    await pickConfigEditor();
    expect(sheetOpen()).toBe(true);
    expect(screen.getByTestId("role-manage-edit")).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole("button", { name: "Close" })[0]!);
    expect(sheetOpen()).toBe(false);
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
    expect(sheetOpen()).toBe(true);
    await resizeTo(1440);
    expect(
      within(screen.getByTestId("role-detail-content")).getByText("Settings and history"),
    ).toBeOnTheScreen();
  });
});
