import { ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse, StaffRoleCode } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, renderWithApi } from "../test/api";
import { fireEvent, screen } from "../test/render";
import { AppTabBar } from "./app-tab-bar";
import { WINDOWS, withTeamLook } from "./team-look.fixtures";

const mockDismissTo = jest.fn();
let mockPathname = "/";
jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: mockDismissTo }),
}));
const mockWindow = { ...WINDOWS.phone };
jest.mock("./use-window-class", () => ({ useWindowClass: () => mockWindow }));
// What waits is asked for elsewhere (use-staff-waiting.test.tsx); here it is added up.
const mockWaiting = { chat: 3, enquiries: 0, weddings: 1, tasks: 2 };
jest.mock("./use-staff-waiting", () => ({ useStaffWaiting: () => mockWaiting }));

/** The phone's bar at a path, with /me in the cache. */
async function renderBar(path: string, me: MeResponse) {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, me);
  await renderWithApi(<AppTabBar />, pendingFetch, { queryClient });
}

const tabs = () => screen.getAllByRole("tab").map((tab) => String(tab.props.accessibilityLabel));
/** The tabs without what each says is waiting. */
const names = () => tabs().map((label) => label.split(",")[0]);

beforeEach(() => {
  mockDismissTo.mockReset();
  setAccessToken("signed-in-token");
});

describe("the phone's tabs with the team's new menu", () => {
  it.each<readonly [StaffRoleCode, string]>([
    ["SA", "Home Inbox Clients Weddings Menu"],
    ["SM", "Home Inbox Clients Weddings Menu"],
    ["HT", "Home Inbox Hotels Weddings Menu"],
    ["FA", "Home Inbox Money Weddings Menu"],
    ["PM", "Home Weddings Tasks Inbox Menu"],
    ["VC", "Home Weddings Vendors Tasks Menu"],
    ["RG", "Home Weddings Tasks Inbox Menu"],
  ])("are the places %s works in, then Menu", async (role, expected) => {
    await renderBar("/home", withTeamLook({ roles: [role] }));
    expect(names().join(" ")).toBe(expected);
    expect(screen.getByRole("tab", { name: /^Home/ })).toBeSelected();
  });

  it("open a place's first page, and the Menu", async () => {
    await renderBar("/home", withTeamLook({ roles: ["SA"] }));
    await fireEvent.press(screen.getByRole("tab", { name: "Clients" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/leads");
    await fireEvent.press(screen.getByRole("tab", { name: "Menu" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/account");
  });

  it("say what waits in each, once", async () => {
    await renderBar("/finance", withTeamLook({ roles: ["PM"] }));
    // The tasks have a tab, so Home doesn't count them again.
    expect(tabs()).toEqual(["Home", "Weddings", "Tasks, 2 waiting", "Inbox, 4 waiting", "Menu"]);
    expect(screen.getByRole("tab", { name: "Menu" })).toBeSelected();
  });

  it("count the tasks on Home where they have no tab", async () => {
    await renderBar("/tasks/7", withTeamLook({ roles: ["SA"] }));
    expect(tabs()[0]).toBe("Home, 2 waiting");
    expect(screen.getByRole("tab", { name: "Home, 2 waiting" })).toBeSelected();
  });

  it("count the Inbox on the Menu that holds it", async () => {
    await renderBar("/tasks/7", withTeamLook({ roles: ["VC"] }));
    expect(tabs()).toEqual(["Home", "Weddings", "Vendors", "Tasks, 2 waiting", "Menu, 4 waiting"]);
    expect(screen.getByRole("tab", { name: "Tasks, 2 waiting" })).toBeSelected();
  });
});
