import { ApiProvider, CHAT_QUERY_KEY, ME_QUERY_KEY } from "@ampm/api-client";
import { drawSurfaces, GOLD, MIDNIGHT } from "@ampm/ui/testing";

import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, TEST_API_BASE } from "../test/api";
import { renderWithProviders, screen } from "../test/render";
import { CLIENT } from "./app-chrome.fixtures";
import { ClientTopNav } from "./client-top-nav";

jest.mock("expo-router", () => ({
  usePathname: () => "/portal",
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn() }),
}));
jest.mock("./use-window-class", () => ({
  useWindowClass: () => ({ isWide: true, isDesktop: true, isRailExpanded: true }),
}));

describe("ClientTopNav as a tablet draws it", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps the chat link and its count when the client leaves the chat, and comes back", async () => {
    drawSurfaces();
    setAccessToken("signed-in-token");
    const queryClient = createTestQueryClient({ staleTime: Infinity });
    queryClient.setQueryData(ME_QUERY_KEY, CLIENT);
    queryClient.setQueryData([...CHAT_QUERY_KEY, "unread"], { conversations: 2, messages: 2 });
    const nav = (pathname: string) => (
      <ApiProvider baseUrl={TEST_API_BASE} fetch={pendingFetch} queryClient={queryClient}>
        <ClientTopNav me={CLIENT} pathname={pathname} />
      </ApiProvider>
    );
    const link = () => screen.getByTestId("client-top-nav-chat");
    const count = () => screen.getByText("2").parent;
    const view = await renderWithProviders(nav("/portal/chat"));
    const drawn = { link: link(), count: count() };
    expect(count()).toHaveStyle({ backgroundColor: MIDNIGHT });

    await view.rerender(nav("/portal"));
    expect(link() === drawn.link).toBe(true);
    expect(count() === drawn.count).toBe(true);
    expect(count()).toHaveStyle({ backgroundColor: GOLD });
    await view.rerender(nav("/portal/chat"));
    expect(link() === drawn.link).toBe(true);
    expect(count() === drawn.count).toBe(true);
  });
});
