import { useState } from "react";
import { Pressable, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ApiProvider, ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, renderWithApi, TEST_API_BASE } from "../test/api";
import { fireEvent, screen, within } from "../test/render";
import { AppChrome } from "./app-chrome";
import { CLIENT, SALES } from "./app-chrome.fixtures";

let mockPathname = "/";
let mockWindow = { isWide: true, isDesktop: true, isRailExpanded: true };

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn() }),
}));
jest.mock("./use-window-class", () => ({ useWindowClass: () => mockWindow }));
jest.mock("./client-chat-presence", () => ({ ClientChatPresence: () => null }));
jest.mock("./client-chat", () => ({
  useClientChatUnread: () => 0,
  useIsChatClient: () => true,
}));

const PHONE = { isWide: false, isDesktop: false, isRailExpanded: false };
const DESK = { isWide: true, isDesktop: true, isRailExpanded: true };

/** A page that would start again if the chrome moved it to another place in the tree. */
function Page() {
  const [presses, setPresses] = useState(0);
  return (
    <Pressable testID="page" onPress={() => setPresses(presses + 1)}>
      <Text>{`pressed ${presses}`}</Text>
    </Pressable>
  );
}

const chrome = () => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 1280, height: 800 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <AppChrome>
      <Page />
    </AppChrome>
  </SafeAreaProvider>
);

async function renderChrome(path: string, person: MeResponse) {
  mockPathname = path;
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  queryClient.setQueryData(ME_QUERY_KEY, person);
  return renderWithApi(chrome(), pendingFetch, { queryClient });
}

beforeEach(() => {
  mockWindow = DESK;
  setAccessToken("signed-in-token");
});

/** The Tab key and a screen reader go through the tree, whatever lies over what. */
describe("AppChrome's order", () => {
  it.each([
    ["the team's menu", "/leads", SALES, "staff-rail"],
    ["the client's navigation", "/hotels", CLIENT, "client-top-nav"],
  ])("has %s before the page", async (_what, path, person, menu) => {
    await renderChrome(path, person);
    const nav = screen.getByTestId("app-chrome-nav");
    expect(within(nav).getByTestId(menu)).toBeOnTheScreen();
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('"testID":"app-chrome-nav"')).toBeLessThan(tree.indexOf('"testID":"page"'));
    // What comes later is drawn over what came before, unless a layer says otherwise.
    expect(nav).toHaveProp("className", expect.stringContaining("z-raised"));
  });

  it("leaves the page as it was when the menu comes and goes with the window's width", async () => {
    const queryClient = await renderChrome("/leads", SALES);
    await fireEvent.press(screen.getByTestId("page"));
    mockWindow = PHONE;
    await screen.rerender(
      <ApiProvider baseUrl={TEST_API_BASE} fetch={pendingFetch} queryClient={queryClient}>
        {chrome()}
      </ApiProvider>,
    );
    expect(screen.queryByTestId("staff-rail")).toBeNull();
    expect(screen.getByText("pressed 1")).toBeOnTheScreen();
  });
});
