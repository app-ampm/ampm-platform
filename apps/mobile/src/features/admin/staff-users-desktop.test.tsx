import type * as ReactModule from "react";

import type { StaffUserView } from "@ampm/core";

import { setToday } from "../../test/clock";
import { act, fireEvent, screen, within } from "../../test/render";
import { StaffUsersScreen } from "./staff-users-screen";
import {
  SECOND_STAFF_USER_ID,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffUserFixture,
} from "./admin.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: mockPush }),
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

function directory(): StaffUserView[] {
  return [
    staffUserFixture(),
    staffUserFixture({
      id: SECOND_STAFF_USER_ID,
      name: "Imran Qureshi",
      email: "imran@example.com",
      status: "disabled",
      mfaEnabled: false,
      roles: ["sales"],
      lastLoginAt: null,
    }),
  ];
}

async function renderDirectory(people = directory()): Promise<void> {
  await renderWithApi(
    <StaffUsersScreen />,
    routedFetch({
      "/admin/staff-users": () => ok({ items: people, nextCursor: null }),
      "/me": () => ok(meFixture()),
    }),
  );
}

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("StaffUsersScreen from 768", () => {
  it("sets the team as a table: the person, their role, when they were last here, their code", async () => {
    await renderDirectory();
    const table = await screen.findByTestId("staff-users-table");
    expect(screen.queryByTestId("staff-users-list")).toBeNull();
    for (const header of ["Person", "Role", "Last here", "Sign-in code"]) {
      expect(within(table).getByText(header)).toBeOnTheScreen();
    }
    const imran = within(table).getByLabelText(
      "Imran Qureshi: Sales / Relationship Manager, Turned off",
    );
    expect(within(imran).getByText("imran@example.com")).toBeOnTheScreen();
    expect(within(imran).getByText("Turned off")).toBeOnTheScreen();
    expect(within(imran).getByText("No")).toBeOnTheScreen();
    const eva = within(table).getByLabelText("Eva Menon: Super Admin, Active");
    expect(within(eva).getByText("2 Nov, 14:00")).toBeOnTheScreen();
    expect(within(eva).getByText("Yes")).toBeOnTheScreen();
  });

  it("gives a colleague how to ring them instead of how they sign in", async () => {
    const { mfaEnabled: _code, lastLoginAt: _last, ...colleague } = staffUserFixture();
    await renderDirectory([colleague]);
    const table = await screen.findByTestId("staff-users-table");
    for (const header of ["Person", "Role", "Phone", "Account"]) {
      expect(within(table).getByText(header)).toBeOnTheScreen();
    }
    expect(within(table).getByText("+919900000000")).toBeOnTheScreen();
    expect(within(table).queryByText(/Last here|Sign-in code/)).toBeNull();
  });

  it("opens a person's record from their row", async () => {
    await renderDirectory();
    await fireEvent.press(await screen.findByLabelText(/^Imran Qureshi:/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/admin/users/[userId]",
      params: { userId: SECOND_STAFF_USER_ID },
    });
  });

  it("puts the search and the one invite button in the header, and no way back while the menu is open", async () => {
    await renderDirectory();
    await screen.findByTestId("staff-users-table");
    const header = within(screen.getByTestId("staff-users-header"));
    expect(header.getByTestId("invite-staff-open")).toBeOnTheScreen();
    expect(header.getByTestId("staff-users-search")).toBeOnTheScreen();
    expect(screen.getAllByTestId("invite-staff-open")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "All settings" })).toBeNull();
  });

  it("offers the way back to the settings where the menu is folded to icons", async () => {
    mockWindow.width = 1024;
    await renderDirectory();
    expect(await screen.findByRole("button", { name: "All settings" })).toBeOnTheScreen();
  });

  it("keeps the phone's rows below 768", async () => {
    mockWindow.width = 390;
    await renderDirectory();
    expect(await screen.findByTestId("staff-users-list")).toBeOnTheScreen();
    expect(screen.queryByTestId("staff-users-table")).toBeNull();
    expect(screen.getAllByTestId("invite-staff-open")).toHaveLength(1);
  });
});

describe("StaffUsersScreen across breakpoints", () => {
  it("keeps a half-typed invitation when the window crosses 768 and 1024", async () => {
    mockWindow.width = 390;
    await renderDirectory();
    await fireEvent.press(await screen.findByTestId("invite-staff-open"));
    await fireEvent.changeText(screen.getByPlaceholderText("e.g. Eva Menon"), "Noor Khan");
    await resizeTo(1440);
    expect(screen.getByTestId("staff-users-table")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Noor Khan")).toBeOnTheScreen();
    await resizeTo(390);
    expect(screen.getByTestId("staff-users-list")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Noor Khan")).toBeOnTheScreen();
  });
});
