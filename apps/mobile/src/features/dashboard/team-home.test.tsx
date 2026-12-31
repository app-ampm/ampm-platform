import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";
import { RECORDED_ROLES, type RecordedRole } from "@/navigation/staff-menu-record.fixtures";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { everyAnswer, failure, ok, renderWithApi, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ANANYA, onBothWeddings } from "../tasks/tasks.test-utils";
import { inr } from "../wedding-late/late.test-utils";
import { NO_VIEWS } from "../wedding-payments/wedding-payments.test-utils";
import { REQUESTS } from "../wedding-requests/wedding-requests.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import { DashboardScreen } from "./dashboard-screen";
import {
  BILLS,
  CALENDAR,
  CHATS,
  FAMILIES,
  homeApi,
  LATE_CHAT,
  LATE_WEDDINGS,
  QUIET,
} from "./team-home.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
  mockWindow.width = 390;
  mockPush.mockReset();
});

type Person = Pick<RecordedRole, "roles" | "customCapabilities">;

/** Someone of these roles in the new look, on both weddings. */
const someone = (person: Person, hasWeddings = true): MeResponse =>
  onBothWeddings(withTeamLook(person, { hasWeddings }));

async function open(me: MeResponse, routes: Readonly<Record<string, Route>> = {}) {
  const api = homeApi(me, routes);
  const client = await renderWithApi(<DashboardScreen />, api.fetch);
  await waitFor(() =>
    expect(screen.queryAllByTestId(/^(home|home-below|dashboard)-loading$/)).toHaveLength(0),
  );
  return { ...api, client };
}

/** The parts of the page, top to bottom, each by its short name. */
const PARTS: Readonly<Record<string, string>> = {
  "home-first": "first",
  "home-all-answered": "answered",
  "home-figures": "figures",
  "dashboard-tasks": "yours",
  "home-waiting": "waiting",
  "home-ahead": "ahead",
  "dashboard-late": "late",
  "home-money": "money",
  "home-empty": "nothing",
};
const parts = (): string =>
  screen
    .queryAllByTestId(new RegExp(`^(${Object.keys(PARTS).join("|")})$`))
    .map(({ props }) => PARTS[String(props.testID)])
    .join(" ");
const figures = (): string =>
  screen
    .queryAllByTestId(/^home-figure-/)
    .map(({ props }) => String(props.testID).replace("home-figure-", ""))
    .join(" ");

/** What each role's home holds on a busy day, on a phone (docs/planning/team-dashboard-plan.md §2). */
interface Expected {
  readonly off: readonly [parts: string, figures: string];
  readonly on: readonly [parts: string, figures: string];
}
const DESK = "first figures yours waiting ahead late money";
const NO_MONEY = "first figures yours waiting ahead late";
const TEAM: Expected = {
  off: ["first", ""],
  on: ["yours first figures ahead late waiting", "tasks chat request"],
};
/** The same, for a role that only reads the chat that waits: it stands under what is theirs to answer. */
const READING_CHATS: Expected = { ...TEAM, off: ["waiting", ""] };
const MANAGER: Expected = {
  off: ["first figures", "chat leads"],
  on: ["yours first figures ahead late waiting money", "tasks chat enquiry request leads"],
};
const EXPECTED: Readonly<Record<string, Expected>> = {
  "the Super Admin": {
    off: ["first figures waiting", "chat enquiry leads hotels subscriptions"],
    on: [DESK, "chat enquiry request leads hotels subscriptions tasks"],
  },
  Sales: {
    off: ["first figures waiting", "chat enquiry leads subscriptions"],
    on: [DESK, "chat enquiry leads subscriptions tasks"],
  },
  "the hotel team": {
    off: ["first figures waiting", "chat enquiry leads hotels"],
    on: [NO_MONEY, "chat enquiry request leads hotels tasks"],
  },
  "a Project Manager": MANAGER,
  Creative: READING_CHATS,
  "the Vendor Coordinator": READING_CHATS,
  RSVP: READING_CHATS,
  Hospitality: TEAM,
  Finance: {
    off: ["first figures waiting", "chat enquiry subscriptions"],
    on: [DESK, "chat enquiry subscriptions tasks"],
  },
  "someone with no role yet": { off: ["nothing", ""], on: ["nothing", ""] },
  "Sales who is also on the hotel team": {
    off: ["first figures waiting", "chat enquiry leads hotels subscriptions"],
    on: [DESK, "chat enquiry request leads hotels subscriptions tasks"],
  },
  "a Project Manager who also designs": MANAGER,
  "a role AMPM made itself, for leads and enquiries": {
    off: ["first figures waiting", "enquiry leads"],
    on: ["first figures waiting", "enquiry leads"],
  },
};

describe("Home for each role (team-dashboard-plan.md, step 8)", () => {
  it.each(RECORDED_ROLES.map((role) => [role.who, role] as const))(
    "shows %s their own parts, with weddings off and on",
    async (who, role) => {
      const expected = EXPECTED[who];
      await open(someone(role, false));
      expect([parts(), figures()]).toEqual(expected?.off);
      await screen.unmount();
      await open(someone(role));
      expect([parts(), figures()]).toEqual(expected?.on);
    },
  );

  it.each(RECORDED_ROLES.map((role) => [role.who, role] as const))(
    "shows %s nothing empty on a day with nothing on it",
    async (who, role) => {
      await open(someone(role), QUIET);
      expect(parts()).toBe(who === "someone with no role yet" ? "nothing" : "answered figures");
    },
  );

  it("asks for nothing that is not the person's", async () => {
    const creative = await open(someone({ roles: ["CD"] }, false));
    expect(creative.asked()).toEqual([CHATS, "/chat/console", "/dashboard", "/me"].sort());
    await screen.unmount();
    const hotels = await open(someone({ roles: ["HT"] }));
    expect(hotels.asked()).not.toContain(FAMILIES);
    expect(hotels.asked()).not.toContain(BILLS);
    await screen.unmount();
    const sales = await open(someone({ roles: ["SM"] }));
    expect(sales.asked()).toContain(FAMILIES);
    expect(sales.asked()).not.toContain(BILLS);
    expect(screen.queryByTestId("home-to-pay")).toBeNull();
  });

  it("leaves today's home to whoever does not have the new look", async () => {
    await open({ ...someone({ roles: ["SA"] }), features: ["weddings"] });
    expect(await screen.findByTestId("dashboard-card-chat")).toBeOnTheScreen();
    expect(screen.queryByTestId("team-home")).toBeNull();
  });

  it("tells somebody new who gives them their role", async () => {
    await open(someone({ roles: [] }));
    expect(screen.getByText(/^A Super Admin gives you your role\./)).toBeOnTheScreen();
  });
});

describe("what comes first", () => {
  it("is the late chat in gold, answered from there, with the money and the rates under it", async () => {
    await open(someone({ roles: ["SA"] }));
    const first = screen.getByTestId("home-first-waiting");
    expect(within(first).getByText("Late, waiting 41 min")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Answer Sana Qureshi" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: LATE_CHAT.id, from: "inbox" },
    });
    await fireEvent.press(screen.getByTestId("home-first-money"));
    expect(mockPush).toHaveBeenCalledWith("/finance/weddings");
    expect(screen.getByTestId("home-first-hotels")).toBeOnTheScreen();
  });

  it("does not name the same person again among those who also wait", async () => {
    await open(someone({ roles: ["SA"] }));
    const waiting = within(screen.getByTestId("home-waiting"));
    expect(waiting.queryByText("Sana Qureshi")).toBeNull();
    expect(waiting.getByText("Ananya Sharma")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("home-waiting-all"));
    expect(mockPush).toHaveBeenCalledWith("/inbox");
  });
});

describe("the figures", () => {
  it("each open their list", async () => {
    await open(someone({ roles: ["SA"] }));
    const chats = screen.getByRole("link", { name: "Chats: 1. One is late" });
    await fireEvent.press(chats);
    expect(mockPush).toHaveBeenCalledWith("/chat");
    await fireEvent.press(screen.getByTestId("home-figure-tasks"));
    expect(mockPush).toHaveBeenCalledWith("/tasks");
  });
});

describe("the parts below", () => {
  it("name what is on in the next 14 days with its day, and leave the tasks out", async () => {
    await open(someone({ roles: ["SA"] }));
    const ahead = within(screen.getByTestId("home-ahead"));
    expect(ahead.getAllByText("Today").length).toBeGreaterThan(0);
    expect(ahead.getByText("Sat 14 Nov")).toBeOnTheScreen();
    expect(ahead.getByText(/Not confirmed yet/)).toBeOnTheScreen();
    expect(ahead.queryByText("Count the chairs")).toBeNull();
    expect(ahead.getByLabelText(/^Saturday 14 November\. .*Sangeet/)).toBeOnTheScreen();
  });

  it("keep what AMPM pays in the panel only the team sees", async () => {
    await open(someone({ roles: ["FA"] }));
    const money = within(screen.getByTestId("home-money"));
    expect(money.getByText("Two payments")).toBeOnTheScreen();
    const toPay = within(screen.getByTestId("home-to-pay"));
    expect(toPay.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(toPay.getByText("₹8,00,000")).toBeOnTheScreen();
    expect(toPay.getByText("₹60,000 of it is late")).toBeOnTheScreen();
  });

  it("show no amount that is nought", async () => {
    const soon = { count: 1, owed: inr(142_000_000) };
    await open(someone({ roles: ["FA"] }), {
      ...QUIET,
      [FAMILIES]: () => ok({ items: [], nextCursor: null, views: { ...NO_VIEWS, soon } }),
    });
    const money = within(screen.getByTestId("home-money"));
    expect(money.getByText("Coming in")).toBeOnTheScreen();
    expect(money.queryByText("Late")).toBeNull();
    expect(screen.queryByTestId("home-to-pay")).toBeNull();
  });

  it("stand in two columns at a desk, what is coming before what is the person's own", async () => {
    mockWindow.width = 1440;
    await open(someone({ roles: ["SA"] }));
    expect(parts()).toBe("first figures ahead late money yours waiting");
    await screen.unmount();
    await open(someone({ roles: ["CD"] }));
    expect(parts()).toBe("yours first figures ahead late waiting");
  });
});

describe("when something cannot be read", () => {
  const broken: Route = () => failure("internal", 500);

  it("says that the day could not be read, and nothing else", async () => {
    await open(someone({ roles: ["SA"] }), { "/dashboard": broken });
    expect(screen.queryByTestId("team-home")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });

  it("says that the chats are missing, and never that everyone has an answer", async () => {
    await open(someone({ roles: ["CD"] }), { ...QUIET, [CHATS]: broken });
    expect(screen.getByText("The chats are missing here")).toBeOnTheScreen();
    expect(screen.queryByTestId("home-all-answered")).toBeNull();
    expect(figures()).toBe("tasks request");
  });

  it("keeps the page while it is read again, rather than starting over", async () => {
    let answer: Route = broken;
    const { client } = await open(someone({ roles: ["SA"] }), {
      [CHATS]: (init) => answer(init),
      [LATE_WEDDINGS]: broken,
    });
    const seen: boolean[] = [];
    answer = (init) => {
      seen.push(screen.queryByText("The chats are missing here") !== null);
      return broken(init);
    };
    await fireEvent.press(screen.getAllByRole("button", { name: /^Try again/ })[0]!);
    await waitFor(() => expect(seen).toEqual([true]));
    expect(screen.getByTestId("team-home")).toBeOnTheScreen();
    expect(screen.getByText("The chats are missing here")).toBeOnTheScreen();
    answer = () => ok({ items: [LATE_CHAT], nextCursor: null });
    await everyAnswer(client);
    await fireEvent.press(screen.getAllByRole("button", { name: /^Try again/ })[0]!);
    expect(await screen.findByText("Answer Sana Qureshi")).toBeOnTheScreen();
    expect(screen.queryByText("The chats are missing here")).toBeNull();
  });

  it("says so for the days, the money, what is late, the requests and the tasks", async () => {
    const { client } = await open(someone({ roles: ["SA"] }), {
      [CALENDAR]: broken,
      [FAMILIES]: broken,
      [LATE_WEDDINGS]: broken,
      [REQUESTS]: broken,
      "/tasks/overview": broken,
      "/tasks": broken,
    });
    await everyAnswer(client);
    expect(screen.getByText("The families’ requests are missing here")).toBeOnTheScreen();
    expect(screen.getByText("The count of tasks is missing here")).toBeOnTheScreen();
    expect(screen.getByText("The next 14 days")).toBeOnTheScreen();
    expect(screen.getByText("Money due")).toBeOnTheScreen();
    expect(screen.queryByTestId("home-ahead")).toBeNull();
    expect(screen.queryByTestId("home-money")).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Try again/ }).length).toBeGreaterThan(4);
  });
});

it("keeps the card of their tasks once the last is ticked", async () => {
  let counts = { late: 0, today: 1, week: 0, later: 0, undated: 0 };
  const wedding = { ...ANANYA, open: 1, late: 0 };
  const api = homeApi(someone({ roles: ["CD"] }), {
    ...QUIET,
    "/tasks/overview": () => ok({ counts, weddings: [wedding] }),
  });
  const client = await renderWithApi(<DashboardScreen />, api.fetch);
  expect(await screen.findByTestId("dashboard-tasks")).toBeOnTheScreen();
  counts = { ...counts, today: 0 };
  await client.invalidateQueries();
  expect(await screen.findByText("Nothing is due")).toBeOnTheScreen();
  expect(screen.getByTestId("dashboard-tasks")).toBeOnTheScreen();
});
