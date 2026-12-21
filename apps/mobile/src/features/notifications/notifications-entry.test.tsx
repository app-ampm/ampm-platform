import type { MeResponse, PrincipalType } from "@ampm/core";

import { setAccessToken } from "@/lib/session";
import { AccountScreen } from "@/features/account/account-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

import { ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";
import { fireEvent, screen } from "../../test/render";

// The More tab and the More screen, both reading the unread count (CP-39, D-210).
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  usePathname: () => "/portal",
  useRouter: () => ({ push: mockPush, replace: jest.fn(), dismissTo: jest.fn() }),
}));

jest.mock("@/navigation/use-window-class", () => ({
  useWindowClass: () => ({ isWide: false, isDesktop: false, isRailExpanded: false }),
}));

function me(type: PrincipalType): MeResponse {
  return {
    principal: {
      type,
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name: "Rhea Client",
      email: null,
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles: type === "staff" ? ["SM"] : [],
    customRoles: [],
    customCapabilities: [],
    memberships: [],
    entitlements: {
      modules: [],
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}

/** The API for one principal, recording every path asked. */
function api(type: PrincipalType, asked: string[]): FetchFn {
  const answers = routedFetch({
    "/me": () => ok(me(type)),
    "/me/notifications/unread-count": () => ok({ unread: 3 }),
  });
  return (input, init) => {
    asked.push(String(input));
    return answers(input, init);
  };
}

beforeEach(() => {
  mockPush.mockReset();
  setAccessToken("signed-in-token");
});

describe("the unread count", () => {
  it("rides on a client's More tab", async () => {
    await renderWithApi(<AppTabBar />, api("client", []));
    expect(await screen.findByRole("tab", { name: "More, 3 waiting" })).toBeOnTheScreen();
  });

  it("stands beside Notifications on a client's More screen, which opens the inbox", async () => {
    await renderWithApi(<AccountScreen />, api("demo", []));
    const row = await screen.findByRole("link", { name: "Notifications, 3 unread" });
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith("/account/notifications");
  });

  it("stands beside Notifications for staff too, on their More and its tab (D-250)", async () => {
    await renderWithApi(<AccountScreen />, api("staff", []));
    const row = await screen.findByRole("link", { name: "Notifications, 3 unread" });
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith("/account/notifications");
    await renderWithApi(<AppTabBar />, api("staff", []));
    expect(await screen.findByRole("tab", { name: "More, 3 waiting" })).toBeOnTheScreen();
  });

  it.each(["staff", "client"] as const)(
    "gives %s a More row to the notification preferences (D-212)",
    async (type) => {
      await renderWithApi(<AccountScreen />, api(type, []));
      await fireEvent.press(await screen.findByRole("link", { name: "Notification preferences" }));
      expect(mockPush).toHaveBeenCalledWith("/account/notification-preferences");
    },
  );
});
