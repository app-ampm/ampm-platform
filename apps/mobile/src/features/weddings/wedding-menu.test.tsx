import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  TEAM_LOOK_FEATURE,
  WEDDINGS_FEATURE,
  type MeResponse,
  type StaffRoleCode,
} from "@ampm/core";

import { setAccessToken } from "@/lib/session";
import { AppChrome } from "@/navigation/app-chrome";
import { PagesFrame } from "@/navigation/pages-frame";
import { WINDOWS } from "@/navigation/team-look.fixtures";
import type { WindowClass } from "@/navigation/use-window-class";

import type { Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import type { WeddingSection } from "./wedding-here";
import { WEDDING_PARTS } from "./wedding-parts.fixtures";
import { WeddingScreen } from "./wedding-screen";
import {
  failure,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
} from "./weddings.test-utils";

/* A wedding's pages in the team's new menu: a list, a row or tiles, and the same ones for each role as there were. */

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockPathname = "/";
let mockWindow: WindowClass;
let mockWidth = 1440;
jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ ...mockRouter, canGoBack: () => true }),
}));
jest.mock("@/navigation/use-window-class", () => ({ useWindowClass: () => mockWindow }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));
// What waits in the places is asked for elsewhere (use-staff-waiting.test.tsx).
jest.mock("@/navigation/use-staff-waiting", () => ({
  useStaffWaiting: () => ({ chat: 0, enquiries: 0, weddings: 0, tasks: 0 }),
}));

const DEVICE = {
  frame: { x: 0, y: 0, width: 1440, height: 900 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const WIDTHS = { phone: 390, tablet: 820, laptop: 1100, wideLaptop: 1240, desktop: 1440 };
const WEDDING = `/weddings/${WEDDING_ID}`;
const COUNTS: Readonly<Record<string, Route>> = {
  [`/approvals-admin/weddings/${WEDDING_ID}`]: () =>
    ok({ counts: { waiting: 6, approved: 0, changesAsked: 0, declined: 0 }, keys: [] }),
  "/client-requests-admin/counts": () =>
    ok({ new: 2, checking: 0, withFamily: 0, toDo: 0, settled: 0, yours: 0, forYou: 2 }),
};

const inNewLook = (roles: MeResponse["roles"], overrides: Partial<MeResponse> = {}): MeResponse =>
  weddingsMe(roles, { ...ON_IT, features: [WEDDINGS_FEATURE, TEAM_LOOK_FEATURE], ...overrides });

interface Opened {
  readonly window: keyof typeof WINDOWS;
  readonly section?: WeddingSection;
  /** The path under the wedding, where it is not its section's own. */
  readonly under?: string;
  readonly me?: MeResponse;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** A page of the wedding in the frame, as the app has it. */
async function open({ window, section = "overview", under, me, routes = COUNTS }: Opened) {
  mockWindow = WINDOWS[window];
  mockWidth = WIDTHS[window];
  mockPathname = `${WEDDING}${under ?? (section === "overview" ? "" : `/${section}`)}`;
  const app = (
    <SafeAreaProvider initialMetrics={DEVICE}>
      <AppChrome>
        <PagesFrame pathname={mockPathname}>
          <WeddingScreen projectId={WEDDING_ID} section={section} />
        </PagesFrame>
      </AppChrome>
    </SafeAreaProvider>
  );
  const { fetch } = weddingsApi(me ?? inNewLook(["SA"]), routes);
  const queryClient = await renderWithApi(app, fetch);
  // Who it is and the wedding, then what each part of the page asks for.
  await waitFor(() => {
    expect(screen.queryByTestId("wedding-loading")).toBeNull();
    expect(queryClient.isFetching()).toBe(0);
  });
  // The last answers are drawn a turn after they came in.
  await act(() => new Promise<void>((done) => setTimeout(done, 0)));
}

const menu = () => within(screen.getByTestId("wedding-pages"));
/** The names of the links in a part of the screen, without what waits on them. */
const namesIn = (testID: string): string[] =>
  within(screen.getByTestId(testID))
    .queryAllByRole("link")
    .map((link) => String(link.props.accessibilityLabel).split(",")[0] ?? "");
const inAnyOrder = (names: readonly string[]) => [...names].sort();

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
  for (const move of Object.values(mockRouter)) move.mockReset();
});

const ROLES = Object.entries(WEDDING_PARTS) as [StaffRoleCode, string][];

describe("each role has the pages it had", () => {
  it.each(ROLES)("%s, in the list beside the places", async (role, parts) => {
    await open({ window: "desktop", me: inNewLook([role]) });
    // The way back to all the weddings is the first link of the list.
    expect(inAnyOrder(namesIn("wedding-pages").slice(1))).toEqual(inAnyOrder(parts.split(", ")));
  });

  it.each(ROLES)("%s, in the row on a tablet", async (role, parts) => {
    await open({ window: "tablet", me: inNewLook([role]) });
    expect(inAnyOrder(namesIn("wedding-pages"))).toEqual(inAnyOrder(parts.split(", ")));
  });

  it.each(ROLES)("%s, as tiles on a phone", async (role, parts) => {
    await open({ window: "phone", me: inNewLook([role]) });
    const others = parts.split(", ").filter((part) => part !== "Overview");
    expect(inAnyOrder(namesIn("wedding-page-tiles"))).toEqual(inAnyOrder(others));
  });

  it("adds up the pages of two roles", async () => {
    await open({ window: "desktop", me: inNewLook(["SM", "HT"]) });
    const both = new Set([...WEDDING_PARTS.SM.split(", "), ...WEDDING_PARTS.HT.split(", ")]);
    expect(inAnyOrder(namesIn("wedding-pages").slice(1))).toEqual(inAnyOrder([...both]));
  });

  it("has the overview alone for a role that may read weddings and nothing in them", async () => {
    const me = inNewLook([], { customCapabilities: ["projects.wedding_projects.read:all"] });
    await open({ window: "desktop", me });
    expect(namesIn("wedding-pages")).toEqual(["All weddings", "Overview"]);
  });
});

describe("the list, from 1280", () => {
  it("names the wedding, groups its pages and says what waits", async () => {
    await open({ window: "desktop", section: "budget" });
    const pages = menu();
    expect(pages.getByText("Ananya & Kabir")).toBeOnTheScreen();
    for (const group of ["Design", "Bookings", "Money", "With the family"]) {
      expect(pages.getAllByText(group)).toHaveLength(1);
    }
    expect(pages.getByRole("link", { name: "Budget" })).toBeSelected();
    expect(await pages.findByRole("link", { name: "Approvals, 6" })).toBeOnTheScreen();
    expect(await pages.findByRole("link", { name: "Requests, 2 waiting" })).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-tabs")).toBeNull();
    expect(screen.queryByTestId("team-pages")).toBeNull();
  });

  it("puts a page in the place of the one that shows, and leads back to all the weddings", async () => {
    await open({ window: "desktop", section: "budget" });
    const pages = menu();
    await fireEvent.press(pages.getByRole("link", { name: "Functions" }));
    expect(mockRouter.dismissTo).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/functions",
      params: { projectId: WEDDING_ID },
    });
    await fireEvent.press(pages.getByRole("link", { name: "All weddings" }));
    expect(mockRouter.dismissTo).toHaveBeenLastCalledWith("/weddings");
    await fireEvent.press(pages.getByRole("link", { name: "Budget" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(2);
  });

  it("needs no arrow back on a page it lists, and keeps it once it is put away", async () => {
    await open({ window: "desktop" });
    const pages = menu();
    expect(screen.getByRole("header", { name: "Ananya & Kabir" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back to weddings" })).toBeNull();
    await fireEvent.press(pages.getByRole("button", { name: "Hide this list" }));
    expect(screen.getByRole("button", { name: "Back to weddings" })).toBeOnTheScreen();
    expect(within(screen.getByTestId("pages-row")).getAllByRole("link")).toHaveLength(13);
    await fireEvent.press(screen.getByRole("button", { name: "Show the list" }));
    expect(menu().getByRole("link", { name: "All weddings" })).toBeOnTheScreen();
  });

  it("marks the page a contract is under", async () => {
    await open({ window: "desktop", section: "contracts", under: "/contracts/7" });
    const pages = menu();
    expect(pages.getByRole("link", { name: "Contracts" })).toBeSelected();
  });

  it("has the weddings' own pages for one that can't be read", async () => {
    const gone = { [`/projects-admin/weddings/${WEDDING_ID}`]: () => failure("not_found", 404) };
    await open({ window: "desktop", routes: gone });
    const pages = within(screen.getByTestId("team-pages"));
    expect(pages.getByRole("link", { name: "All weddings" })).toBeOnTheScreen();
    expect(pages.getByRole("link", { name: "Start a wedding" })).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-pages")).toBeNull();
  });
});

describe("on a phone", () => {
  it("opens another page over the overview from its tile, and has no row there", async () => {
    await open({ window: "phone" });
    const tiles = within(screen.getByTestId("wedding-page-tiles"));
    expect(screen.queryByTestId("pages-row")).toBeNull();
    expect(screen.queryByTestId("wedding-tabs")).toBeNull();
    expect(await tiles.findByRole("link", { name: "Requests, 2 waiting" })).toBeOnTheScreen();
    expect(await tiles.findByRole("link", { name: "Approvals, 6" })).toBeOnTheScreen();
    await fireEvent.press(tiles.getByRole("link", { name: "Designs" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/designs",
      params: { projectId: WEDDING_ID },
    });
  });

  it("names the wedding on another page, with the way back to it and the row of the others", async () => {
    await open({ window: "phone", section: "people" });
    expect(screen.getByRole("header", { name: "People and settings" })).toBeOnTheScreen();
    expect(screen.getByText("Ananya & Kabir, 12 to 14 February 2027")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-page-tiles")).toBeNull();
    const row = within(screen.getByTestId("pages-row"));
    expect(row.getByRole("link", { name: "People" })).toBeSelected();
    await fireEvent.press(row.getByRole("link", { name: "Overview" }));
    expect(mockRouter.dismissTo).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING_ID },
    });
    await fireEvent.press(screen.getByRole("button", { name: "Ananya & Kabir" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("whoever it is not switched on for", () => {
  it.each(["desktop", "tablet", "phone"] as const)(
    "has the tabs there were, %s",
    async (window) => {
      await open({ window, me: weddingsMe(["SA"], ON_IT) });
      expect(screen.getByTestId("wedding-tabs")).toBeOnTheScreen();
      expect(screen.getAllByRole("tab")).toHaveLength(13);
      expect(screen.queryByTestId("wedding-pages")).toBeNull();
      expect(screen.queryByTestId("wedding-page-tiles")).toBeNull();
      expect(screen.getByRole("button", { name: "Back to weddings" })).toBeOnTheScreen();
    },
  );
});
