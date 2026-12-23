import { ApiProvider, CHAT_QUERY_KEY, ME_QUERY_KEY } from "@ampm/api-client";
import { drawSurfaces, GOLD, MIDNIGHT } from "@ampm/ui/testing";

import { setAccessToken } from "@/lib/session";

import {
  createTestQueryClient,
  ok,
  pendingFetch,
  renderWithApi,
  routedFetch,
  TEST_API_BASE,
} from "../test/api";
import { renderWithProviders, screen } from "../test/render";
import { CLIENT, FAMILY } from "./app-chrome.fixtures";
import { ClientTopNav } from "./client-top-nav";

jest.mock("expo-router", () => ({
  usePathname: () => "/portal",
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn() }),
}));
let mockIsDesktop = true;
jest.mock("./use-window-class", () => ({
  useWindowClass: () => ({ isWide: true, isDesktop: mockIsDesktop, isRailExpanded: mockIsDesktop }),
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

describe("ClientTopNav for a wedding's own family (D-320)", () => {
  afterEach(() => {
    mockIsDesktop = true;
  });
  const show = async (pathname: string) => {
    setAccessToken("signed-in-token");
    const queryClient = createTestQueryClient({ staleTime: Infinity });
    queryClient.setQueryData(ME_QUERY_KEY, FAMILY);
    const api = routedFetch({
      "/client-requests/counts": () => ok({ open: 4, needReply: 2 }),
      "/me/notifications/unread-count": () => ok({ unread: 3 }),
    });
    await renderWithApi(<ClientTopNav me={FAMILY} pathname={pathname} />, api, { queryClient });
  };
  const areas = () =>
    screen
      .getAllByRole("link")
      .map((link) => String(link.props.accessibilityLabel))
      .filter((label) => !/^(Chat|Account)/.test(label));

  it("has Requests in More's place at a desk, and the unseen notices on the avatar", async () => {
    await show("/portal/wedding/requests");
    expect(await screen.findByRole("link", { name: /^Requests, 2/ })).toBeSelected();
    expect(screen.getByRole("link", { name: "Wedding" })).not.toBeSelected();
    expect(areas().map((label) => label.replace(/,.*/, ""))).toEqual([
      "Home",
      "Hotels",
      "Wedding",
      "Approvals",
      "Requests",
    ]);
    expect(await screen.findByRole("link", { name: /^Account, Rhea Client, 3/ })).toBeOnTheScreen();
  });

  it("keeps More on a tablet, which shows no avatar", async () => {
    mockIsDesktop = false;
    await show("/portal/wedding/requests/r1");
    expect(await screen.findByRole("link", { name: /^More/ })).toBeSelected();
    expect(screen.queryByRole("link", { name: /^Requests/ })).toBeNull();
  });
});
