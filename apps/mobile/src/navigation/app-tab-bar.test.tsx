import type { QueryClient } from "@tanstack/react-query";

import { ME_QUERY_KEY } from "@ampm/api-client";
import type { EntitlementModule, MeResponse, PrincipalType, StaffRoleCode } from "@ampm/core";

import { WAITING } from "@/features/chat-console/chat-console.fixtures";
import { ENQUIRY } from "@/features/consultancy/consultancy.fixtures";
import { setAccessToken } from "@/lib/session";

import {
  createTestQueryClient,
  failure,
  ok,
  pendingFetch,
  renderWithApi,
  TEST_API_BASE,
} from "../test/api";
import { act, fireEvent, screen } from "../test/render";
import { AppTabBar } from "./app-tab-bar";

// The bar reads the path and moves between areas through the router; the window class decides
// whether a phone tab bar is drawn at all. Variables named mock* may be read inside jest.mock.
const mockDismissTo = jest.fn();
let mockPathname = "/";
let mockIsWide = false;

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: mockDismissTo }),
}));

jest.mock("./use-window-class", () => ({
  useWindowClass: () => ({ isWide: mockIsWide, isDesktop: false, isRailExpanded: false }),
}));

function me(
  type: PrincipalType,
  roles: StaffRoleCode[],
  modules: EntitlementModule[] = [],
): MeResponse {
  return {
    principal: {
      type,
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name: type === "staff" ? "Sameer Sales" : "Rhea Client",
      email: null,
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles,
    customRoles: [],
    customCapabilities: [],
    memberships: [],
    entitlements: {
      modules,
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}

const OTHER_ENQUIRY_ID = "018f0000-0000-7000-8000-0000000000e9";
const ENDED_ENQUIRY_ID = "018f0000-0000-7000-8000-0000000000ea";
const OTHER_CHAT_ID = "018f0000-0000-7000-8000-0000000000c7";
const THIRD_CHAT_ID = "018f0000-0000-7000-8000-0000000000c8";

/** A client whose plan holds the enquiries. */
const ASSISTED = me("client", [], ["hotel_discovery", "saved_hotels", "hotel_assistance"]);

type FetchFn = typeof fetch;
/**
 * Renders the bar at a path, with /me already in the cache (seeded) or left to the fetch; staleTime
 * Infinity so React Query never refetches the seed.
 */
async function renderBar(
  path: string,
  seed?: MeResponse,
  fetchImpl: FetchFn = pendingFetch,
): Promise<QueryClient> {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  if (seed) queryClient.setQueryData(ME_QUERY_KEY, seed);
  return renderWithApi(<AppTabBar />, fetchImpl, { queryClient });
}

beforeEach(() => {
  mockDismissTo.mockReset();
  mockIsWide = false;
  setAccessToken("signed-in-token");
});

const tabLabels = () => screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel);

describe("AppTabBar for a client", () => {
  it("shows the five client tabs with the area of the path selected", async () => {
    await renderBar("/portal/requests/018f0000-0000-7000-8000-0000000000e1", ASSISTED);
    expect(tabLabels()).toEqual(["Home", "Hotels", "Enquiries", "Wedding, Locked", "More"]);
    expect(screen.getByRole("tab", { name: "Enquiries" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Home" })).not.toBeSelected();
  });

  it.each([
    ["Hotels", "/hotels/saved"],
    ["Hotels", "/hotels/compare"],
    ["Enquiries", "/portal/requests"],
    // A proposal is part of its enquiry, and the plan opens from More, wherever they sit in the address.
    ["Enquiries", "/portal/proposals/p1"],
    ["More", "/portal/plan"],
    ["Home", "/portal/chat"],
  ])("selects %s on %s", async (name, path) => {
    await renderBar(path, ASSISTED);
    expect(screen.getByRole("tab", { name })).toBeSelected();
    expect(screen.getAllByRole("tab", { selected: true })).toHaveLength(1);
  });

  it("counts the proposals waiting for the client's answer, from the API", async () => {
    const enquiries: FetchFn = (input) =>
      Promise.resolve(
        String(input).includes("/consultancy/enquiries")
          ? ok({
              items: [
                { ...ENQUIRY, status: "client_decision", proposalAnswer: null },
                { ...ENQUIRY, id: OTHER_ENQUIRY_ID, proposalAnswer: "revision_requested" },
                // Its day is over: it can no longer be answered, so nothing waits (D-282).
                { ...ENQUIRY, id: ENDED_ENQUIRY_ID, answerBy: "2020-01-01" },
              ],
              nextCursor: null,
            })
          : ok({ count: 0 }),
      );
    await renderBar("/portal", ASSISTED, enquiries);
    expect(await screen.findByRole("tab", { name: "Enquiries, 1 waiting" })).toBeOnTheScreen();
  });

  it("counts on Home the chats AMPM has answered, since a phone opens the chat from there", async () => {
    const chats: FetchFn = (input) =>
      Promise.resolve(
        String(input).endsWith("/chat/conversations/unread")
          ? ok({ conversations: 2, messages: 5 })
          : ok({ count: 0, items: [], nextCursor: null }),
      );
    await renderBar("/hotels", ASSISTED, chats);
    expect(await screen.findByRole("tab", { name: "Home, 2 waiting" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "More" })).toBeOnTheScreen();
  });

  it("asks nothing about chats for a demo, who has none", async () => {
    const asked: string[] = [];
    await renderBar("/portal", me("demo", []), (input) => {
      asked.push(String(input));
      return Promise.resolve(ok({ count: 0 }));
    });
    expect(screen.getByRole("tab", { name: "Home" })).toBeOnTheScreen();
    expect(asked.filter((url) => url.includes("/chat/"))).toEqual([]);
  });

  it("locks the enquiries of an account whose plan does not hold them, on the page that says so", async () => {
    await renderBar("/portal", me("client", []));
    expect(tabLabels()).toEqual(["Home", "Hotels", "Enquiries, Locked", "Wedding, Locked", "More"]);
    await fireEvent.press(screen.getByRole("tab", { name: "Enquiries, Locked" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/portal/requests");
  });

  it("selects Home on the portal itself", async () => {
    await renderBar("/portal", me("client", []));
    expect(screen.getByRole("tab", { name: "Home" })).toBeSelected();
  });

  it("gives a demo prospect the tabs it has something on, More selected on the account", async () => {
    await renderBar("/account", me("demo", []));
    expect(tabLabels()).toEqual(["Home", "Hotels", "Wedding, Locked", "More"]);
    expect(screen.getByRole("tab", { name: "More" })).toBeSelected();
  });

  it("opens a demo's Wedding tab on the sample, once weddings are switched on (D-316)", async () => {
    const demo = me("demo", [], ["wedding_workspace"]);
    await renderBar("/portal", { ...demo, features: ["weddings"] });
    expect(tabLabels()).toEqual(["Home", "Hotels", "Wedding", "More"]);
  });

  it("opens an area through the router", async () => {
    await renderBar("/portal", me("client", []));
    await fireEvent.press(screen.getByRole("tab", { name: "Hotels" }));
    await fireEvent.press(screen.getByRole("tab", { name: "More" }));
    expect(mockDismissTo.mock.calls).toEqual([["/hotels"], ["/account"]]);
  });

  it("opens the page that explains a locked tab", async () => {
    await renderBar("/portal", me("client", []));
    await fireEvent.press(screen.getByRole("tab", { name: "Wedding, Locked" }));
    expect(mockDismissTo.mock.calls).toEqual([["/portal/wedding"]]);
  });

  it("selects Wedding on its own page, not Home above it", async () => {
    await renderBar("/portal/wedding", me("client", []));
    expect(screen.getByRole("tab", { name: "Wedding, Locked" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Home" })).not.toBeSelected();
  });
});

describe("AppTabBar for staff", () => {
  it("shows Sales its areas with the area of the path selected", async () => {
    await renderBar("/leads/018f0000-0000-7000-8000-0000000000a1", me("staff", ["SM"]));
    const labels = screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel);
    // Home first, every staff member's dashboard (D-233), then who is waiting on AMPM. Hotels and
    // Finance don't fit beside them on a phone, so they are in More.
    expect(labels).toEqual(["Home", "Inbox", "Enquiries", "Clients", "More"]);
    expect(screen.getByRole("tab", { name: "Clients" })).toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Enquiries" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/enquiries");
  });

  it("shows More as open on an area that waits there", async () => {
    await renderBar("/finance", me("staff", ["SM"]));
    expect(screen.getByRole("tab", { name: "More" })).toBeSelected();
  });

  it("counts who is waiting on AMPM, from the API", async () => {
    const counts: FetchFn = (input) =>
      Promise.resolve(
        String(input).endsWith("/dashboard")
          ? ok({
              leads: null,
              enquiries: { waiting: 7, hotelReplied: 2 },
              hotels: null,
              subscriptions: null,
            })
          : ok({
              items: [
                WAITING,
                { ...WAITING, id: OTHER_CHAT_ID },
                { ...WAITING, id: THIRD_CHAT_ID },
              ],
              nextCursor: null,
            }),
      );
    await renderBar("/home", me("staff", ["SM"]), counts);
    expect(await screen.findByRole("tab", { name: "Enquiries, 7 waiting" })).toBeOnTheScreen();
    expect(await screen.findByRole("tab", { name: "Inbox, 3 waiting" })).toBeOnTheScreen();
  });

  it("puts their weddings and tasks beside Home, counting what is late or due today", async () => {
    const counts = { late: 2, today: 1, week: 5, later: 0, undated: 0 };
    const mine: FetchFn = (input) =>
      Promise.resolve(ok(String(input).includes("who=mine") ? { counts, weddings: [] } : null));
    await renderBar("/tasks", { ...me("staff", ["CD"]), features: ["weddings"] }, mine);
    expect(await screen.findByRole("tab", { name: "Tasks, 3 waiting" })).toBeSelected();
    expect(tabLabels()).toEqual(["Home", "Weddings", "Tasks, 3 waiting", "Inbox", "More"]);
  });
});

describe("AppTabBar when /me fails", () => {
  const fails: FetchFn = () => Promise.resolve(failure("internal", 500));

  it.each([
    ["on a phone", false],
    ["on a window 768 or wider, where the layout draws no navigation either", true],
  ] as const)("keeps only More, the way to retry and sign out, %s", async (_case, isWide) => {
    mockIsWide = isWide;
    await renderBar("/leads", undefined, fails);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(["More"]);
    await fireEvent.press(screen.getByRole("tab", { name: "More" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/account");
  });

  it("selects More on the account screen", async () => {
    await renderBar("/account", undefined, fails);
    expect(await screen.findByRole("tab", { name: "More" })).toBeSelected();
  });
});

describe("AppTabBar without a session", () => {
  it.each<[string, boolean]>([
    ["on a phone", false],
    ["on a window 768 or wider", true],
  ])("never asks for /me and keeps only More, the way to sign in, %s", async (_case, isWide) => {
    setAccessToken(null);
    mockIsWide = isWide;
    const asked: string[] = [];
    const recording: FetchFn = (input) => {
      asked.push(String(input));
      return Promise.resolve(failure("unauthenticated", 401));
    };
    await renderBar("/leads", undefined, recording);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(["More"]);
    await fireEvent.press(screen.getByRole("tab", { name: "More" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/account");
    expect(asked).toEqual([]);
  });
});

describe("AppTabBar follows the session while it stays mounted", () => {
  /** The API answering /me with `body`, recording each URL it is asked. */
  const answering =
    (asked: string[], body: MeResponse): FetchFn =>
    (input) => {
      asked.push(String(input));
      return Promise.resolve(ok(body));
    };

  it("drops to More and asks nothing for /me once signing out drops the session", async () => {
    const asked: string[] = [];
    const queryClient = await renderBar(
      "/portal",
      me("client", []),
      answering(asked, me("client", [])),
    );
    expect(screen.getAllByRole("tab")).toHaveLength(5);
    // Signing out drops the token and clears the cache (navigation/sign-out.ts).
    await act(() => {
      setAccessToken(null);
      queryClient.clear();
    });
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual(["More"]);
    // The signed-in bar asked only for the unread count of More's badge, never for /me.
    expect(asked.filter((url) => url.endsWith("/me"))).toEqual([]);
  });

  it("asks for /me once signing in stores a token, and shows the person's tabs", async () => {
    setAccessToken(null);
    const asked: string[] = [];
    await renderBar("/leads", undefined, answering(asked, me("staff", ["SM"])));
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    await act(() => setAccessToken("signed-in-token"));
    expect(await screen.findByRole("tab", { name: "Clients" })).toBeSelected();
    // Beside More's unread count, /me is asked for once.
    expect(asked.filter((url) => url.endsWith("/me"))).toEqual([`${TEST_API_BASE}/me`]);
  });
});

describe("AppTabBar draws nothing", () => {
  it("on a window 768 or wider, where the layout draws the navigation", async () => {
    mockIsWide = true;
    await renderBar("/portal", me("client", []));
    expect(screen.queryByTestId("app-tab-bar")).toBeNull();
  });

  it("while /me loads", async () => {
    const queryClient = await renderBar("/portal");
    expect(queryClient.getQueryState(ME_QUERY_KEY)?.status).toBe("pending");
    expect(screen.queryByTestId("app-tab-bar")).toBeNull();
  });
});
