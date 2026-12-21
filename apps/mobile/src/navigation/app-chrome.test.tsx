import { focusManager } from "@tanstack/react-query";
import { Text } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

import { ApiProvider, CHAT_QUERY_KEY, ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, ok, pendingFetch, renderWithApi, TEST_API_BASE } from "../test/api";
import { act, fireEvent, screen, within } from "../test/render";
import { AppChrome } from "./app-chrome";
import { ADMIN, CLIENT, DEMO, SALES } from "./app-chrome.fixtures";

// The chrome reads the path and moves between areas through the router; the window class says
// whether the window is wide and the rail expanded. Variables named mock* may be read in jest.mock.
const mockDismissTo = jest.fn();
const mockReplace = jest.fn();
let mockPathname = "/";
let mockWindow = { isWide: true, isDesktop: true, isRailExpanded: true };

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: mockDismissTo, replace: mockReplace }),
}));

// A client in the portal holds the chat socket (D-222); here it never connects.
const mockSocket = {
  connected: false,
  active: false,
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
};
const mockIo = jest.fn(() => mockSocket);
jest.mock("socket.io-client", () => ({ io: () => mockIo() }));

jest.mock("./use-window-class", () => ({
  useWindowClass: () => mockWindow,
}));

/** What the screens under the chrome are told to keep clear of. */
function InsetsProbe() {
  const { top, left } = useSafeAreaInsets();
  return <Text>{`insets ${top} ${left}`}</Text>;
}

const FOLDED = { isWide: true, isDesktop: true, isRailExpanded: false };

const DEVICE = {
  frame: { x: 0, y: 0, width: 1024, height: 768 },
  insets: { top: 24, left: 44, right: 44, bottom: 20 },
};

/** The chrome around a stand-in for the stack. */
function chrome() {
  return (
    <SafeAreaProvider initialMetrics={DEVICE}>
      <AppChrome>
        <InsetsProbe />
      </AppChrome>
    </SafeAreaProvider>
  );
}

/** The chrome at a path, with /me (and the chat's unread count) in the cache (never refetched). */
async function renderChrome(path: string, seed: MeResponse, chatUnread = 0) {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, seed);
  queryClient.setQueryData([...CHAT_QUERY_KEY, "unread"], {
    conversations: chatUnread,
    messages: chatUnread,
  });
  await renderWithApi(chrome(), pendingFetch, { queryClient });
}

beforeEach(() => {
  mockDismissTo.mockReset();
  mockReplace.mockReset();
  mockWindow = { isWide: true, isDesktop: true, isRailExpanded: true };
  setAccessToken("signed-in-token");
});

describe("AppChrome on a page that is not the person's (D-266)", () => {
  it.each([
    ["a client on the team's home", "/home", CLIENT, "/portal"],
    ["staff on the portal", "/portal/plan", SALES, "/home"],
    ["a demo on the plan page", "/portal/plan", DEMO, "/portal"],
  ])("takes %s to their own", async (_who, path, seed, home) => {
    await renderChrome(path, seed);
    expect(mockReplace).toHaveBeenCalledWith(home);
  });

  it("does so on a phone too, where no navigation is drawn", async () => {
    mockWindow = { isWide: false, isDesktop: false, isRailExpanded: false };
    await renderChrome("/home", CLIENT);
    expect(mockReplace).toHaveBeenCalledWith("/portal");
  });

  it("leaves a person on their own page", async () => {
    await renderChrome("/portal/plan", CLIENT);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe("AppChrome for staff", () => {
  it("draws the rail of the granted areas beside the stack, the area of the path selected", async () => {
    await renderChrome("/leads/018f0000-0000-7000-8000-0000000000a1", SALES);
    expect(screen.getByTestId("staff-rail")).toBeOnTheScreen();
    expect(screen.getByText("AMPM")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Leads and clients" })).toBeSelected();
    // Sales holds no incidents key, so the Tasks area (the field notes) stays out of its rail.
    expect(screen.queryByRole("button", { name: "Tasks and operations" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Enquiries" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/enquiries");
    // The open area's pages are under it.
    await fireEvent.press(screen.getByRole("button", { name: "Client accounts" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/leads/accounts");
    // The menu lies over the screens' left edge: they keep clear of it (44 + 268) and the top.
    expect(screen.getByText("insets 24 312")).toBeOnTheScreen();
  });

  it("names the person and their roles, and signs out", async () => {
    await renderChrome("/account", SALES);
    expect(screen.getByText("Sameer Sales")).toBeOnTheScreen();
    expect(screen.getByText("Sales / Relationship Manager")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("folds the rail to icons with their names below 1200", async () => {
    mockWindow = FOLDED;
    await renderChrome("/enquiries", SALES);
    expect(screen.getByText("A")).toBeOnTheScreen();
    expect(screen.queryByText("Sameer Sales")).toBeNull();
    expect(screen.getByRole("button", { name: "Enquiries" })).toBeSelected();
    expect(screen.getByText("Clients")).toBeOnTheScreen();
    expect(screen.getByText("Settings")).toBeOnTheScreen();
    // Folded, the rail is 80 wide.
    expect(screen.getByText("insets 24 124")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Your account, Sameer Sales" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/account");
  });

  it("opens the whole menu over the page from the folded one, and closes it on a page", async () => {
    mockWindow = FOLDED;
    await renderChrome("/admin/users", ADMIN);
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Open the menu" }));
    const menu = within(screen.getByTestId("staff-menu"));
    // Every page of the open area is there; the page it lies over keeps its place.
    await fireEvent.press(menu.getByRole("button", { name: "History" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/admin/audit");
    expect(screen.queryByTestId("staff-menu")).toBeNull();
    expect(screen.getByText("insets 24 124")).toBeOnTheScreen();
  });

  it("keeps the whole menu open on an area with pages, to choose one", async () => {
    mockWindow = FOLDED;
    await renderChrome("/home", ADMIN);
    await fireEvent.press(screen.getByRole("button", { name: "Open the menu" }));
    const menu = () => within(screen.getByTestId("staff-menu"));
    await fireEvent.press(menu().getByRole("button", { name: "Hotels" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/hotels-admin");
    expect(screen.getByTestId("staff-menu")).toBeOnTheScreen();
    await fireEvent.press(menu().getByRole("button", { name: "Inbox" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/chat");
    expect(screen.queryByTestId("staff-menu")).toBeNull();
  });

  it.each([
    ["the list of its pages, for whoever runs the platform", ADMIN, "/admin"],
    ["the person's account, for anyone else", SALES, "/account"],
  ])("opens Settings from the folded menu on %s", async (_case, person, href) => {
    mockWindow = FOLDED;
    await renderChrome("/home", person);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
    expect(mockDismissTo).toHaveBeenCalledWith(href);
  });

  it("draws the rail's frame from the first paint, before /me answers", async () => {
    mockPathname = "/leads";
    await renderWithApi(chrome(), pendingFetch);
    expect(screen.getByTestId("staff-rail")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Leads and clients" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(screen.getByText("insets 24 312")).toBeOnTheScreen();
  });
});

describe("AppChrome for a client", () => {
  it("draws the top navigation above the stack, the area of the path selected", async () => {
    await renderChrome("/hotels/saved", CLIENT);
    expect(screen.getByTestId("client-top-nav")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Hotels" })).toBeSelected();
    await fireEvent.press(screen.getByRole("link", { name: "Home" }));
    await fireEvent.press(screen.getByRole("link", { name: "Account, Rhea Client" }));
    expect(mockDismissTo.mock.calls).toEqual([["/portal"], ["/account"]]);
    // The bar lies over the screens' top edge: they keep clear of it (24 + 40 + 10 + 48) and the sides.
    expect(screen.getByText("insets 122 44")).toBeOnTheScreen();
  });

  it("draws the bar from the first paint, keeping the avatar's place until /me answers", async () => {
    mockPathname = "/hotels";
    await renderWithApi(chrome(), pendingFetch);
    expect(screen.getByTestId("client-top-nav")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Hotels" })).toBeSelected();
    expect(screen.queryByRole("link", { name: /^Account/ })).toBeNull();
    expect(screen.getByText("insets 122 44")).toBeOnTheScreen();
  });

  it("waits for /me on the account, a route of both audiences", async () => {
    mockPathname = "/account";
    await renderWithApi(chrome(), pendingFetch);
    expect(screen.queryByTestId("client-top-nav")).toBeNull();
    expect(screen.queryByTestId("staff-rail")).toBeNull();
  });

  it("shows the five areas, More marked current on the account, the locked one said to be", async () => {
    await renderChrome("/account", CLIENT);
    const bar = within(screen.getByTestId("client-top-nav"));
    expect(bar.getByRole("link", { name: "More" })).toBeSelected();
    expect(bar.getByRole("link", { name: "More" })).toHaveProp("aria-current", "page");
    // The avatar opens the account too, but only one item says it is the current page.
    expect(bar.getByRole("link", { name: "Account, Rhea Client" })).not.toHaveProp("aria-current");
    expect(bar.getByRole("link", { name: "Enquiries" })).toBeOnTheScreen();
    expect(bar.getByRole("link", { name: "Wedding, Locked" })).toBeOnTheScreen();
  });

  it("gives a client the Chat pill with the conversations AMPM answered, and holds the chat socket", async () => {
    mockIo.mockClear();
    await renderChrome("/portal/chat", CLIENT, 2);
    const chat = screen.getByRole("link", { name: "Chat with AMPM, 2 waiting" });
    expect(chat).toBeSelected();
    expect(screen.getByRole("link", { name: "Home" })).not.toBeSelected();
    await fireEvent.press(chat);
    expect(mockDismissTo).toHaveBeenCalledWith("/portal/chat");
    expect(mockIo).toHaveBeenCalledTimes(1);
  });

  it("gives a demo prospect no Chat pill and no chat socket", async () => {
    mockIo.mockClear();
    await renderChrome("/portal", DEMO);
    expect(screen.getByTestId("client-top-nav")).toBeOnTheScreen();
    expect(screen.queryByTestId("client-top-nav-chat")).toBeNull();
    expect(mockIo).not.toHaveBeenCalled();
  });

  it("leaves the avatar out below 1024, where More opens the account and the five areas fill the bar", async () => {
    mockWindow = { isWide: true, isDesktop: false, isRailExpanded: false };
    await renderChrome("/portal", CLIENT);
    expect(screen.getByRole("link", { name: "More" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: /^Account/ })).toBeNull();
  });

  it("opens the page that explains a locked area", async () => {
    await renderChrome("/portal", CLIENT);
    await fireEvent.press(screen.getByRole("link", { name: "Wedding, Locked" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/portal/wedding");
  });
});

const ME_URL = `${TEST_API_BASE}/me`;

/** The API answering /me for Sales, recording each URL it is asked. */
function recordingApi(asked: string[]): typeof fetch {
  return (input) => {
    asked.push(String(input));
    return Promise.resolve(ok(SALES));
  };
}

/** The window loses and regains focus: React Query refetches what is stale, a tick later. */
async function regainFocus(): Promise<void> {
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The /me reads alone: a signed-in rail also asks for the unread notices (D-250). */
const meCalls = (asked: readonly string[]) => asked.filter((url) => url === ME_URL);

describe("AppChrome and the session", () => {
  afterEach(() => {
    focusManager.setFocused(undefined);
  });

  it("asks nothing for /me on sign-in, then draws the rail once signing in navigates", async () => {
    setAccessToken(null);
    mockPathname = "/sign-in";
    const asked: string[] = [];
    const api = recordingApi(asked);
    const queryClient = await renderWithApi(chrome(), api);
    expect(asked).toEqual([]);
    // Signing in stores the token and clears the cache, then navigates; the navigation renders the
    // chrome again (features/auth/sign-in-screen.tsx).
    await act(() => {
      setAccessToken("signed-in-token");
      queryClient.clear();
    });
    mockPathname = "/leads";
    await screen.rerender(
      <ApiProvider baseUrl={TEST_API_BASE} fetch={api} queryClient={queryClient}>
        {chrome()}
      </ApiProvider>,
    );
    expect(await screen.findByTestId("staff-rail")).toBeOnTheScreen();
    expect(meCalls(asked)).toEqual([ME_URL]);
  });

  it("takes the rail away on signing out, and asks /me no more when the window regains focus", async () => {
    mockPathname = "/leads";
    const asked: string[] = [];
    await renderWithApi(chrome(), recordingApi(asked));
    expect(await screen.findByTestId("staff-rail")).toBeOnTheScreen();
    await regainFocus();
    expect(meCalls(asked)).toEqual([ME_URL, ME_URL]);
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.queryByTestId("staff-rail")).toBeNull();
    await regainFocus();
    expect(meCalls(asked)).toEqual([ME_URL, ME_URL]);
  });

  it.each<[string, string, boolean]>([
    ["on sign-in, with a refused token still held", "/sign-in", true],
    ["on the gallery", "/gallery", true],
    ["on the entry redirect", "/", true],
    ["on a phone, where it draws nothing", "/leads", false],
  ])("asks nothing for /me %s, even on a regained focus", async (_case, path, isWide) => {
    mockPathname = path;
    mockWindow = { isWide, isDesktop: isWide, isRailExpanded: isWide };
    const asked: string[] = [];
    await renderWithApi(chrome(), recordingApi(asked));
    await regainFocus();
    expect(asked).toEqual([]);
  });
});

describe("AppChrome draws nothing around the stack", () => {
  it.each([
    ["on a phone", "/leads", SALES, false],
    ["on sign-in", "/sign-in", SALES, true],
    ["on the gallery", "/gallery", CLIENT, true],
    ["on the entry redirect", "/", CLIENT, true],
    ["on the other audience's routes", "/portal", SALES, true],
  ] as const)("%s", async (_case, path, seed, isWide) => {
    mockWindow = { isWide, isDesktop: isWide, isRailExpanded: isWide };
    await renderChrome(path, seed);
    expect(screen.queryByTestId("staff-rail")).toBeNull();
    expect(screen.queryByTestId("client-top-nav")).toBeNull();
    expect(screen.getByText("insets 24 44")).toBeOnTheScreen();
  });
});
