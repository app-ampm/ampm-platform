import type * as ReactModule from "react";

import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { StaffUserDetailScreen } from "./staff-user-detail-screen";
import {
  STAFF_USER_ID,
  meFixture,
  ok,
  renderWithApi,
  rolesCatalogue,
  routedFetch,
  staffUserFixture,
  type FetchFn,
} from "./admin.test-utils";

const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: mockDismissTo, replace: jest.fn(), push: jest.fn() }),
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

const RECORD = `/admin/staff-users/${STAFF_USER_ID}`;

/** The record and the roles catalogue; a role change answers when `release` is called. */
function recordFetch(gate?: { release?: () => void }): FetchFn {
  const routes = routedFetch({
    [RECORD]: () => ok(staffUserFixture({ roles: ["super_admin", "finance"] })),
    "/admin/roles/assignable": () => ok(rolesCatalogue()),
    "/me": () => ok(meFixture()),
  });
  return (input, init) => {
    if (!String(input).includes(`/admin/users/${STAFF_USER_ID}/roles`)) return routes(input, init);
    return new Promise<Response>((resolve) => {
      const answer = (): void => resolve(ok(null));
      if (gate) gate.release = answer;
      else answer();
    });
  };
}

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("StaffUserDetailScreen header", () => {
  it("sets the roles under the name, with the way back to everyone", async () => {
    await renderWithApi(<StaffUserDetailScreen userId={STAFF_USER_ID} />, recordFetch());
    const header = await screen.findByTestId("staff-user-header");
    await screen.findByTestId("role-super_admin");
    expect(within(header).getByRole("header", { name: "Eva Menon" })).toBeOnTheScreen();
    // An account that works needs no word about it.
    expect(within(header).queryByText("Active")).toBeNull();
    expect(within(header).getByText("Super Admin, Finance / Accounts")).toBeOnTheScreen();
    await fireEvent.press(within(header).getByRole("button", { name: "People" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/admin/users");
  });
});

describe("StaffUserDetailScreen columns", () => {
  it("sets their roles and their sign-in beside how to reach them from 1024", async () => {
    await renderWithApi(<StaffUserDetailScreen userId={STAFF_USER_ID} />, recordFetch());
    const columns = await screen.findByTestId("staff-user-columns");
    expect(columns.props.className).toContain("flex-row");
    const [main, side] = columns.children;
    if (typeof main !== "object" || typeof side !== "object") throw new Error("two columns");
    expect(within(main).getByTestId("staff-user-roles")).toBeOnTheScreen();
    expect(within(side).getByTestId("staff-user-card")).toBeOnTheScreen();
    expect(within(side).getByTestId("staff-user-actions")).toBeOnTheScreen();
  });

  it("stacks them below 1024", async () => {
    mockWindow.width = 768;
    await renderWithApi(<StaffUserDetailScreen userId={STAFF_USER_ID} />, recordFetch());
    expect((await screen.findByTestId("staff-user-columns")).props.className).toContain("flex-col");
  });

  it("keeps a role change that is still saving when the window crosses 1024", async () => {
    mockWindow.width = 768;
    const gate: { release?: () => void } = {};
    await renderWithApi(<StaffUserDetailScreen userId={STAFF_USER_ID} />, recordFetch(gate));
    await fireEvent.press(await screen.findByTestId("role-finance"));
    // Saving: the checklist holds still until the server answers.
    await waitFor(() => expect(screen.getByTestId("role-super_admin")).toBeDisabled());
    await resizeTo(1440);
    expect(screen.getByTestId("staff-user-columns").props.className).toContain("flex-row");
    expect(screen.getByTestId("role-super_admin")).toBeDisabled();
    await act(() => gate.release?.());
    expect(await screen.findByText("Finance / Accounts removed")).toBeOnTheScreen();
  });
});
