import { fireEvent, screen, within } from "../../test/render";
import { LeadFunnelScreen } from "./lead-funnel-screen";
import {
  failure,
  leadFunnelViewFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./sales.test-utils";

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => true,
    dismissTo: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  }),
}));

// The window's width picks the layout: the sections stacked below 1024, side by side from there.
const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  mockWindow.width = 1280;
});

const FUNNEL_PATH = "/crm/reports/lead-funnel";

function funnelFetch(roles: ReturnType<typeof staffMeFixture>["roles"]): FetchFn {
  return routedFetch({
    "/me": () => ok(staffMeFixture(roles)),
    [FUNNEL_PATH]: () => ok(leadFunnelViewFixture()),
  });
}

describe("LeadFunnelScreen", () => {
  it("shows Sales how far the leads got, and where they came from, each bar with its count", async () => {
    await renderWithApi(<LeadFunnelScreen />, funnelFetch(["SM"]));
    const stages = within(await screen.findByTestId("funnel-by-stage"));
    expect(stages.getByLabelText("New: 6")).toBeOnTheScreen();
    expect(stages.getByLabelText("Contacted: 3")).toBeOnTheScreen();
    const sources = within(screen.getByTestId("funnel-by-source"));
    expect(sources.getByLabelText("Instagram: 7")).toBeOnTheScreen();
    expect(sources.getByLabelText("Referral: 5")).toBeOnTheScreen();
  });

  it("titles each card with what its numbers show, and adds them up in a note", async () => {
    await renderWithApi(<LeadFunnelScreen />, funnelFetch(["SM"]));
    expect(
      await screen.findByRole("header", { name: "1 in 6 leads becomes a client" }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Instagram brings the most leads" })).toBeTruthy();
    expect(screen.getByTestId("funnel-total")).toHaveTextContent(
      "12 leads in all: 9 still open, 2 now clients and 1 closed.",
    );
    expect(screen.getByText("Every lead we have had")).toBeOnTheScreen();
  });

  it("sets the two cards side by side from 1024, so no bar spans the desktop", async () => {
    await renderWithApi(<LeadFunnelScreen />, funnelFetch(["SM"]));
    const columns = await screen.findByTestId("funnel-columns");
    expect(columns.props.className).toEqual(expect.stringContaining("flex-row"));
    const [stage, source] = columns.children as unknown as Parameters<typeof within>[0][];
    expect(within(stage).getByTestId("funnel-by-stage")).toBeOnTheScreen();
    expect(within(source).getByTestId("funnel-by-source")).toBeOnTheScreen();
  });

  it("stacks the cards on a phone, the choice of days over them and a way back", async () => {
    mockWindow.width = 390;
    await renderWithApi(<LeadFunnelScreen />, funnelFetch(["SM"]));
    const columns = await screen.findByTestId("funnel-columns");
    expect(columns.props.className).toEqual(expect.stringContaining("flex-col"));
    const header = within(screen.getByTestId("funnel-header"));
    expect(header.queryByTestId("funnel-window")).toBeNull();
    expect(screen.getByTestId("funnel-window")).toBeOnTheScreen();
    await fireEvent.press(header.getByRole("button", { name: "Back" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("keeps the choice of days beside the title on a desktop, with no back button", async () => {
    await renderWithApi(<LeadFunnelScreen />, funnelFetch(["SM"]));
    const header = within(await screen.findByTestId("funnel-header"));
    expect(header.getByTestId("funnel-window")).toBeOnTheScreen();
    expect(header.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("hides the report from a role without its key, and never asks for it", async () => {
    const paths: string[] = [];
    const base = funnelFetch(["HT"]);
    const spy: FetchFn = (input, init) => {
      paths.push(String(input));
      return base(input, init);
    };
    await renderWithApi(<LeadFunnelScreen />, spy);
    expect(await screen.findByTestId("funnel-forbidden")).toBeOnTheScreen();
    expect(screen.queryByTestId("funnel-total")).toBeNull();
    expect(paths.some((p) => p.includes("/crm/reports/lead-funnel"))).toBe(false);
  });

  it("asks again for the days chosen", async () => {
    const urls: string[] = [];
    const base = funnelFetch(["SM"]);
    const spy: FetchFn = (input, init) => {
      urls.push(String(input));
      return base(input, init);
    };
    await renderWithApi(<LeadFunnelScreen />, spy);
    await screen.findByTestId("funnel-total");
    await fireEvent.press(screen.getByText("30 days"));
    expect(urls.some((url) => url.includes("/crm/reports/lead-funnel?from="))).toBe(true);
  });

  it("offers signing in, not the refusal, when the session has ended (/me fails)", async () => {
    const fetch = routedFetch({
      "/me": () => failure("unauthenticated", 401),
      [FUNNEL_PATH]: () => ok(leadFunnelViewFixture()),
    });
    await renderWithApi(<LeadFunnelScreen />, fetch);
    expect(await screen.findByText("Sign in to see the report")).toBeOnTheScreen();
    expect(screen.queryByTestId("funnel-forbidden")).toBeNull();
  });

  it("says so when no lead came in those days", async () => {
    const fetch = routedFetch({
      "/me": () => ok(staffMeFixture(["SM"])),
      [FUNNEL_PATH]: () => ok(leadFunnelViewFixture({ total: 0, byStatus: [], bySource: [] })),
    });
    await renderWithApi(<LeadFunnelScreen />, fetch);
    expect(await screen.findByTestId("funnel-empty")).toBeOnTheScreen();
  });
});
