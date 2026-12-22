import { ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { APPROVAL, approvalsApi, LATER } from "@/features/approvals/approvals.fixtures";
import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, ok, pendingFetch, renderWithApi, type FetchFn } from "../test/api";
import { screen } from "../test/render";
import { AppTabBar } from "./app-tab-bar";

let mockPathname = "/";
jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: jest.fn() }),
}));
jest.mock("./use-window-class", () => ({
  useWindowClass: () => ({ isWide: false, isDesktop: false, isRailExpanded: false }),
}));

/** A client whose wedding AMPM is planning. */
const FAMILY: MeResponse = {
  principal: {
    type: "client",
    userId: "018f0000-0000-7000-8000-00000000cafe",
    name: "Rhea Client",
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
  },
  roles: [],
  customRoles: [],
  customCapabilities: [],
  memberships: [],
  entitlements: {
    modules: ["hotel_discovery", "hotel_assistance", "wedding_workspace"],
    readOnlyModules: [],
    hotelReach: [],
    financeReach: [],
    requestTypes: { wedding: [], account: [] },
  },
  isDemo: false,
  features: ["weddings"],
};

/** The bar at a path, with /me already read, so that nothing asks for it again. */
async function renderBar(path: string, fetchImpl: FetchFn = pendingFetch): Promise<void> {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, FAMILY);
  await renderWithApi(<AppTabBar />, fetchImpl, { queryClient });
}

beforeEach(() => setAccessToken("signed-in-token"));

describe("AppTabBar for a wedding's own family (D-318)", () => {
  it.each([
    ["Approvals", "/portal/approvals"],
    ["Approvals", "/portal/approvals/decided"],
    ["Approvals", "/portal/proposals/p1"],
    // More keeps the enquiries, which are part of finding the hotel.
    ["Hotels", "/portal/requests"],
    ["Wedding", "/portal/wedding"],
  ])("has Approvals in place of Enquiries, with %s selected on %s", async (name, path) => {
    await renderBar(path);
    const labels = screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel);
    expect(labels).toEqual(["Home", "Hotels", "Wedding", "Approvals", "More"]);
    expect(screen.getByRole("tab", { name })).toBeSelected();
    expect(screen.getAllByRole("tab", { selected: true })).toHaveLength(1);
  });

  it("counts what needs their own yes, and not what waits for somebody else", async () => {
    const theirs = { ...LATER, canDecide: false };
    const rest: FetchFn = () => Promise.resolve(ok({ count: 0, items: [], nextCursor: null }));
    await renderBar("/portal", approvalsApi([APPROVAL, theirs], rest));
    expect(await screen.findByRole("tab", { name: "Approvals, 1 waiting" })).toBeOnTheScreen();
  });
});
