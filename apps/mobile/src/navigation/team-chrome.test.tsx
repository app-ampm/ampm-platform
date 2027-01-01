import { Text } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

import { ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import type * as Menus from "@/areas/menus";
import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, renderWithApi } from "../test/api";
import { fireEvent, screen, within } from "../test/render";
import { AppChrome } from "./app-chrome";
import { ADMIN as OLD_ADMIN } from "./app-chrome.fixtures";
import { PagesFrame } from "./pages-frame";
import { useIsListed } from "./team-look";
import { WINDOWS, withTeamLook } from "./team-look.fixtures";
import type { WindowClass } from "./use-window-class";

// The frame reads the path and moves through the router; variables named mock* may be read in jest.mock.
const mockDismissTo = jest.fn();
let mockPathname = "/";
let mockWindow: WindowClass;

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: mockDismissTo, replace: jest.fn() }),
}));
jest.mock("./use-window-class", () => ({ useWindowClass: () => mockWindow }));
// A phone has the new menu at once; a browser fetches it with the team's pages (areas/menus.web.ts).
let mockIsFetched = true;
jest.mock("@/areas/menus", () => {
  const menus = jest.requireActual<typeof Menus>("@/areas/menus");
  return {
    ...menus,
    useTeamMenuAt: (isWanted: boolean) => (mockIsFetched ? menus.useTeamMenuAt(isWanted) : null),
  };
});
// What waits is asked for elsewhere (use-staff-waiting.test.tsx); here it is added up.
const mockWaiting = { chat: 3, enquiries: 0, weddings: 1, tasks: 2 };
jest.mock("./use-staff-waiting", () => ({ useStaffWaiting: () => mockWaiting }));

const DEVICE = {
  frame: { x: 0, y: 0, width: 1024, height: 768 },
  insets: { top: 24, left: 0, right: 0, bottom: 20 },
};

/** What a page under the frame is told: what to keep clear of, and whether the menu lists it. */
function PageProbe() {
  const { top, left } = useSafeAreaInsets();
  return <Text>{`insets ${top} ${left}, listed ${String(useIsListed(false))}`}</Text>;
}

/** The frame at a path as the browser has it, with /me in the cache. */
async function renderAt(path: string, me: MeResponse) {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, me);
  const app = (
    <SafeAreaProvider initialMetrics={DEVICE}>
      <AppChrome>
        <PagesFrame pathname={path}>
          <PageProbe />
        </PagesFrame>
      </AppChrome>
    </SafeAreaProvider>
  );
  await renderWithApi(app, pendingFetch, { queryClient });
}

const ADMIN = withTeamLook({ roles: ["SA"] });

beforeEach(() => {
  mockDismissTo.mockReset();
  mockWindow = WINDOWS.desktop;
  mockIsFetched = true;
  mockWaiting.enquiries = 0;
  setAccessToken("signed-in-token");
});

describe("the team's new menu in the frame", () => {
  it("draws the places, and the pages of the open one beside them", async () => {
    await renderAt("/leads/accounts", ADMIN);
    expect(screen.queryByTestId("staff-rail")).toBeNull();
    const places = within(screen.getByTestId("team-places"));
    expect(places.getByRole("link", { name: "Clients" })).toBeSelected();
    const pages = within(screen.getByTestId("team-pages"));
    expect(pages.getByRole("link", { name: "Client accounts" })).toBeSelected();
    // The pages under them start clear of both: 80 and 236.
    expect(screen.getByText("insets 24 316, listed true")).toBeOnTheScreen();
    await fireEvent.press(pages.getByRole("link", { name: "Where leads come from" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/leads/funnel");
    await fireEvent.press(places.getByRole("link", { name: "Hotels" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/hotels-admin");
  });

  it("keeps its room, and never shows the old menu, while a browser still fetches it", async () => {
    mockIsFetched = false;
    await renderAt("/leads/accounts", ADMIN);
    expect(screen.queryByTestId("staff-rail")).toBeNull();
    expect(screen.queryByTestId("team-places")).toBeNull();
    expect(screen.getByText(/^insets 24 316, /)).toBeOnTheScreen();
  });

  it("puts the pages in a row on top where the window is narrower", async () => {
    mockWindow = WINDOWS.tablet;
    await renderAt("/leads/accounts", ADMIN);
    const row = within(screen.getByTestId("pages-row"));
    expect(row.getByRole("link", { name: "Client accounts" })).toBeSelected();
    expect(screen.getByText(/^insets \d+ 80, listed true$/)).toBeOnTheScreen();
    await fireEvent.press(row.getByRole("link", { name: "Leads" }));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/leads");
  });

  it("gives a record the whole window beside the places", async () => {
    mockWindow = WINDOWS.laptop;
    await renderAt("/leads/7", ADMIN);
    expect(screen.queryByTestId("team-pages")).toBeNull();
    expect(screen.getByText("insets 24 80, listed false")).toBeOnTheScreen();
  });

  it("puts the list away and brings it back", async () => {
    await renderAt("/leads", ADMIN);
    await fireEvent.press(screen.getByRole("button", { name: "Hide this list" }));
    expect(screen.getByText(/^insets \d+ 80, listed true$/)).toBeOnTheScreen();
    expect(within(screen.getByTestId("pages-row")).getAllByRole("link")).toHaveLength(3);
    await fireEvent.press(screen.getByRole("button", { name: "Show the list" }));
    expect(screen.getByText("insets 24 316, listed true")).toBeOnTheScreen();
  });

  it("brings the list back from a record too", async () => {
    await renderAt("/leads/7", ADMIN);
    await fireEvent.press(screen.getByRole("button", { name: "Hide this list" }));
    await fireEvent.press(screen.getByRole("button", { name: "Show the list" }));
    expect(screen.getByText("insets 24 316, listed true")).toBeOnTheScreen();
  });

  it("counts on Everything what the place counts, whatever else a custom role may read", async () => {
    // They may answer families, but no wedding is theirs to open, so the Inbox has no page of requests for them.
    const reads = ["creative.live_chat_conversations_messages", "consultancy.enquiries"];
    const answers = ["creative.client_requests.read:all", "creative.client_requests.update:all"];
    const customCapabilities = [...reads.map((what) => `${what}.read:all`), ...answers];
    mockWaiting.enquiries = 2;
    await renderAt("/inbox", withTeamLook({ roles: [], customCapabilities }));
    const places = within(screen.getByTestId("team-places"));
    expect(places.getByRole("link", { name: "Inbox, 5 waiting" })).toBeOnTheScreen();
    const pages = within(screen.getByTestId("team-pages"));
    expect(pages.getByRole("link", { name: "Everything, 5 waiting" })).toBeSelected();
    expect(pages.queryByRole("link", { name: /Families/ })).toBeNull();
  });

  it("says what waits, on the place and on the page it is about", async () => {
    await renderAt("/weddings/requests", ADMIN);
    const places = within(screen.getByTestId("team-places"));
    expect(places.getByRole("link", { name: "Inbox, 4 waiting" })).toBeOnTheScreen();
    const pages = within(screen.getByTestId("team-pages"));
    expect(pages.getByRole("link", { name: "Chats, 3 waiting" })).toBeOnTheScreen();
    expect(pages.getByRole("link", { name: "Families’ requests, 1 waiting" })).toBeSelected();
    expect(pages.getByRole("link", { name: "Hotel requests" })).toBeOnTheScreen();
  });

  it("draws no places on a phone, and the pages in a row over the page", async () => {
    mockWindow = WINDOWS.phone;
    await renderAt("/leads", ADMIN);
    expect(screen.queryByTestId("team-places")).toBeNull();
    expect(within(screen.getByTestId("pages-row")).getAllByRole("link")).toHaveLength(3);
  });
});

describe("whoever it is not switched on for", () => {
  it.each(["desktop", "tablet", "phone"] as const)("has the menu there was, %s", async (name) => {
    mockWindow = WINDOWS[name];
    await renderAt("/leads/accounts", OLD_ADMIN);
    expect(screen.queryByTestId("team-places")).toBeNull();
    expect(screen.queryByTestId("team-pages")).toBeNull();
    expect(screen.queryAllByTestId("staff-rail")).toHaveLength(name === "phone" ? 0 : 1);
    // The page keeps its own answer.
    expect(screen.getByText(/listed false$/)).toBeOnTheScreen();
  });
});
