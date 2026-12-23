import type { ReactNode } from "react";

import type { MeResponse, StaffDashboard } from "@ampm/core";

import { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { conversation } from "../chat/chat.fixtures";
import { HENNA, overviewFixture, PERMIT, taskRoutes } from "../tasks/tasks.test-utils";
import { OTHER_LATE } from "../wedding-late/late.test-utils";
import { ADMIN, COUNTS } from "../wedding-requests/wedding-requests.test-utils";
import { DashboardScreen } from "./dashboard-screen";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: mockReplace }),
  // The shared Link renders Expo Router's with `asChild`: the pressable it wraps is what shows.
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

const DATA: StaffDashboard = {
  leads: { new: 6, newThisWeek: 2 },
  enquiries: { waiting: 5, hotelReplied: 0 },
  hotels: { staleRates: 3, maxAgeDays: 90 },
  subscriptions: { expiring: 4, noticeDays: 7 },
};

const WAITING = conversation({
  status: "open",
  assignee: null,
  accountName: "Nisha & Arjun",
  lastMessage: {
    senderType: "client",
    body: "Is March free?",
    createdAt: new Date(Date.now() - 40 * 60_000).toISOString(),
  },
  lastMessageAt: new Date(Date.now() - 40 * 60_000).toISOString(),
});

function api(me: MeResponse, data: StaffDashboard, routes = {}): FetchFn {
  return routedFetch({
    "/projects-admin/late": () => ok({ items: [] }),
    ...routes,
    "/me": () => ok(me),
    "/dashboard": () => ok(data),
    "/chat/conversations": () => ok({ items: [WAITING], nextCursor: null }),
    "/chat/console": () => ok({ cannedReplies: [], unassignedAlertMinutes: 15 }),
  });
}

beforeEach(() => mockPush.mockClear());

describe("DashboardScreen (TW-01, D-233)", () => {
  it("shows a Super Admin every list, the overdue chat first with its way in", async () => {
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["SA"]), DATA));
    const chat = await screen.findByTestId("dashboard-card-chat");
    expect(screen.getByTestId("dashboard-card-leads")).toBeOnTheScreen();
    expect(screen.getByTestId("dashboard-card-enquiries")).toBeOnTheScreen();
    expect(screen.getByTestId("dashboard-card-subscriptions")).toBeOnTheScreen();
    expect(within(chat).getByText("One chat has waited over 15 minutes")).toBeOnTheScreen();
    await fireEvent.press(within(chat).getByTestId("dashboard-attention-open"));
    expect(mockPush).toHaveBeenCalledWith("/chat");
    expect(screen.getByText("Three hotels have old rates")).toBeOnTheScreen();
    const chats = within(screen.getByTestId("dashboard-chats"));
    expect(chats.getByText("Nisha & Arjun")).toBeOnTheScreen();
    expect(chats.getByText("Is March free?")).toBeOnTheScreen();
  });

  it("greets the person by their first name", async () => {
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["FA"]), DATA));
    expect(await screen.findByText(/^Good (morning|afternoon|evening), Farah$/)).toBeOnTheScreen();
  });

  it("asks a signed-out person to sign in instead of loading for ever (D-266)", async () => {
    await renderWithApi(<DashboardScreen />, () =>
      Promise.resolve(failure("unauthenticated", 401)),
    );
    expect(await screen.findByText("Sign in to see your day")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-loading")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows Finance its cards and no hotels, which its areas do not include", async () => {
    const finance = { ...DATA, leads: null };
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["FA"]), finance));
    expect(await screen.findByTestId("dashboard-card-subscriptions")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-card-leads")).toBeNull();
    expect(screen.queryByTestId("dashboard-card-hotels")).toBeNull();
  });

  it("says everyone has an answer when nobody waits", async () => {
    const answered = { ...DATA, enquiries: { waiting: 0, hotelReplied: 0 } };
    const base = api(staffMeFixture(["SA"]), answered);
    await renderWithApi(<DashboardScreen />, (input, init) =>
      String(input).includes("/chat/conversations")
        ? Promise.resolve(ok({ items: [], nextCursor: null }))
        : base(input, init),
    );
    expect(await screen.findByText("Everyone has an answer")).toBeOnTheScreen();
    expect(await screen.findByText("No client is waiting for a reply.")).toBeOnTheScreen();
  });

  it("offers a new lead only to who may create one", async () => {
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["SM"]), DATA));
    await fireEvent.press(await screen.findByTestId("dashboard-new-lead"));
    expect(await screen.findByTestId("new-lead-submit")).toBeOnTheScreen();
  });

  it("tells a team member with nothing to count yet what comes next", async () => {
    const none: StaffDashboard = {
      leads: null,
      enquiries: null,
      hotels: null,
      subscriptions: null,
    };
    await renderWithApi(<DashboardScreen />, api(staffMeFixture([]), none));
    expect(await screen.findByTestId("dashboard-empty")).toBeOnTheScreen();
    expect(screen.getByText(/A Project Manager adds you/)).toBeOnTheScreen();
  });
});

describe("Yours today, once weddings are on (D-319)", () => {
  const NONE: StaffDashboard = {
    leads: null,
    enquiries: null,
    hotels: null,
    subscriptions: null,
  };
  const withTasks = (roles: MeResponse["roles"]): MeResponse => ({
    ...staffMeFixture(roles),
    features: ["weddings"],
  });

  it("shows what the person has to do now, and says how much in the greeting", async () => {
    const asked: string[] = [];
    const base = api(
      withTasks(["SA"]),
      DATA,
      taskRoutes({ "/tasks": () => ok({ items: [HENNA, PERMIT], nextCursor: null }) }),
    );
    await renderWithApi(<DashboardScreen />, (input, init) => {
      asked.push(String(input));
      return base(input, init);
    });
    const yours = within(await screen.findByTestId("dashboard-tasks"));
    expect(await yours.findByText(HENNA.title)).toBeOnTheScreen();
    expect(await screen.findByText(/Two things are yours today\.$/)).toBeOnTheScreen();
    expect(asked.some((url) => url.endsWith("/tasks?who=mine&when=due&limit=5"))).toBe(true);
    await fireEvent.press(yours.getByTestId("dashboard-tasks-all"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/tasks", params: { who: "mine" } });
  });

  it("says what is late on their weddings, and nothing of it while weddings are off (D-340)", async () => {
    const late = { "/projects-admin/late": () => ok({ items: [OTHER_LATE] }) };
    const on = await renderWithApi(
      <DashboardScreen />,
      api(withTasks(["PM"]), NONE, taskRoutes(late)),
    );
    const panel = within(await screen.findByTestId("dashboard-late"));
    expect(panel.getByText("Rhea & Aarav")).toBeOnTheScreen();
    expect(panel.getByText("One late task")).toBeOnTheScreen();
    // A phone has no menu of Home's pages: its calendar is a row here (D-341).
    await fireEvent.press(screen.getByTestId("home-calendar"));
    expect(mockPush).toHaveBeenCalledWith("/home/calendar");
    await on.unmount();
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["SA"]), DATA, late));
    expect(await screen.findByTestId("dashboard-card-leads")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-late")).toBeNull();
    expect(screen.queryByTestId("home-calendar")).toBeNull();
  });

  it("never says everyone has an answer while a family's request waits (D-344)", async () => {
    const requests = { [`${ADMIN}/counts`]: () => ok({ ...COUNTS, forYou: 2 }) };
    const base = api(withTasks(["VC"]), NONE, taskRoutes(requests));
    await renderWithApi(<DashboardScreen />, (input, init) =>
      String(input).includes("/chat/conversations")
        ? Promise.resolve(ok({ items: [], nextCursor: null }))
        : base(input, init),
    );
    const card = within(await screen.findByTestId("dashboard-card-requests"));
    expect(card.getByText("Two requests wait for you")).toBeOnTheScreen();
    expect(screen.queryByText("Everyone has an answer")).toBeNull();
    await fireEvent.press(card.getByTestId("dashboard-attention-open"));
    expect(mockPush).toHaveBeenCalledWith("/weddings/requests");
  });

  it("gives someone with no list of their own their tasks instead of an empty page", async () => {
    const late = overviewFixture({
      counts: { late: 0, today: 0, week: 2, later: 0, undated: 0 },
    });
    const routes = taskRoutes({
      "/tasks": () => ok({ items: [], nextCursor: null }),
      "/tasks/overview": () => ok(late),
    });
    await renderWithApi(<DashboardScreen />, api(withTasks(["VC"]), NONE, routes));
    expect(await screen.findByText("Nothing of yours is late or due today.")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-empty")).toBeNull();
    expect(screen.queryByText(/yours today\./)).toBeNull();
  });
});
