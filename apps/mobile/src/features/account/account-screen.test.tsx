import type { QueryClient } from "@tanstack/react-query";
import { Linking } from "react-native";

import { WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { getAccessToken, setAccessToken } from "@/lib/session";

import {
  failure,
  jsonResponse,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
  type Route,
} from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { onWedding } from "../own-weddings/own-weddings.fixtures";
import { NO_PLAN, TERM } from "../portal/portal.fixtures";
import { CLIENT, CREATIVE, DEMO, STAFF } from "./account.fixtures";
import { AccountScreen } from "./account-screen";
import type * as RouterStub from "../portal/portal.test-router";

// The screen opens the other pages and signs out through the router. Variables named mock* may be
// read inside jest.mock.
const mockPush = jest.fn();
const mockReplace = jest.fn();

const mockTrials = { shown: true };
jest.mock("@/navigation/trial-screens", () => ({ showsTrialScreens: () => mockTrials.shown }));
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
  }),
);

// A phone unless a test widens the window to see the desktop arrangement.
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

/** The More screen under the API; the client comes back for the cache spies of the sign-out tests. */
function renderScreen(fetchImpl: FetchFn): Promise<QueryClient> {
  return renderWithApi(<AccountScreen />, fetchImpl);
}

/** The API for one person; anything not given is a 404, as for a stranger. */
const serves = (me: MeResponse, more: Readonly<Record<string, Route>> = {}): FetchFn =>
  routedFetch({ "/me": () => ok(me), ...more });

/** What waits for a client: a proposal to answer, two replies, three notices, and a plan that runs. */
const WAITING: Readonly<Record<string, Route>> = {
  "/consultancy/enquiries": () => ok({ items: [ENQUIRY], nextCursor: null }),
  "/chat/conversations/unread": () => ok({ conversations: 2, messages: 4 }),
  "/me/notifications/unread-count": () => ok({ unread: 3 }),
  "/crm/portal/plan": () => ok({ ...NO_PLAN, current: TERM }),
};

beforeEach(() => {
  mockWindow.width = 390;
  mockTrials.shown = true;
  setToday("2026-12-21T06:30:00.000Z");
  setAccessToken("signed-in-token");
  mockPush.mockReset();
  mockReplace.mockReset();
});

describe("AccountScreen", () => {
  it("shows the loading skeleton under the More header while /me is pending", async () => {
    await renderScreen(() => new Promise<Response>(() => {}));
    expect(screen.getByText("More")).toBeOnTheScreen();
    expect(screen.getByTestId("account-loading")).toBeOnTheScreen();
  });

  it("heads a team member's page with their name, role and email, and the wedding they work on", async () => {
    await renderScreen(serves(STAFF));
    const person = within(await screen.findByTestId("person"));
    expect(person.getByRole("header", { name: "Sameer Sales" })).toBeOnTheScreen();
    expect(person.getByRole("image", { name: "Sameer Sales" })).toBeOnTheScreen();
    // The role by the name the staff rail gives it, not its code.
    expect(person.getByText("Sales / Relationship Manager")).toBeOnTheScreen();
    expect(person.getByText("sales@example.com")).toBeOnTheScreen();
    const weddings = within(screen.getByTestId("weddings"));
    expect(weddings.getByText("Project lead")).toBeOnTheScreen();
    expect(screen.queryByText(uiCopy.error.title)).toBeNull();
  });

  it("heads a client's page with whose side they speak for, and what waits for them", async () => {
    await renderScreen(serves(CLIENT, WAITING));
    const person = within(await screen.findByTestId("person"));
    expect(person.getByText("For the bride’s side")).toBeOnTheScreen();
    expect(person.getByText("+91 98765 43210")).toBeOnTheScreen();
    expect(
      await screen.findByRole("link", { name: "My enquiries, 1 to answer" }),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("link", { name: "Messages, 2 new" })).toBeOnTheScreen();
    expect(await screen.findByRole("link", { name: "Notifications, 3 new" })).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: "Your plan, until 10 January" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/plan");
    // A client's weddings are not a list of roles: the line under their name says it.
    expect(screen.queryByTestId("weddings")).toBeNull();
  });

  it("puts what a family asked for first, and counts what waits for them (D-320)", async () => {
    const counts = () => ok({ open: 3, needReply: 1 });
    await renderScreen(
      serves(onWedding(CLIENT), { ...WAITING, "/client-requests/counts": counts }),
    );
    await fireEvent.press(await screen.findByRole("link", { name: "Your requests, 1 to answer" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/wedding/requests");
  });

  it("offers a demo only what a demo has", async () => {
    await renderScreen(serves(DEMO));
    const person = within(await screen.findByTestId("person"));
    expect(person.getByText("Demo account")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Notifications" })).toBeOnTheScreen();
    for (const name of [/^My enquiries/, /^Your requests/, /^Messages/, /^Your plan/])
      expect(screen.queryByRole("link", { name })).toBeNull();
  });

  it("opens the two texts on AMPM's site", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderScreen(serves(CLIENT));
    await fireEvent.press(await screen.findByRole("link", { name: "Privacy notice" }));
    await fireEvent.press(screen.getByRole("link", { name: "Terms" }));
    expect(openURL.mock.calls.map(([url]) => url.replace(/^.*\//, "/"))).toEqual([
      "/privacy",
      "/terms",
    ]);
  });

  it("lists the areas a phone's tabs have no room for, and names those outside the role", async () => {
    // Sales: Home, Inbox, Hotel requests and Clients are tabs, so Hotels and Finance wait here.
    await renderScreen(serves(STAFF));
    await fireEvent.press(await screen.findByRole("link", { name: "Finance and reports" }));
    await fireEvent.press(screen.getByRole("link", { name: "Component gallery" }));
    expect(mockPush.mock.calls).toEqual([["/finance"], ["/gallery"]]);
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
  });

  it("says how many tasks are due beside the area the tabs have no room for", async () => {
    const counts = { late: 1, today: 2, week: 3, later: 0, undated: 0 };
    await renderScreen(
      serves(
        { ...STAFF, roles: ["SA"], features: [WEDDINGS_FEATURE] },
        { "/tasks/overview": () => ok({ counts, weddings: [] }) },
      ),
    );
    const area = await screen.findByRole("link", { name: "Tasks and operations, 3 due" });
    await fireEvent.press(area);
    expect(mockPush).toHaveBeenCalledWith("/tasks");
  });

  it("says which areas aren't part of a role", async () => {
    await renderScreen(serves(CREATIVE));
    expect(
      await screen.findByText(
        "Hotel requests, Leads and clients, Hotels and Finance and reports aren’t part of your role.",
      ),
    ).toBeOnTheScreen();
  });

  it("gives a Super Admin the admin pages on a phone", async () => {
    await renderScreen(serves({ ...STAFF, roles: ["SA"] }));
    await fireEvent.press(await screen.findByRole("link", { name: "Settings" }));
    expect(mockPush).toHaveBeenCalledWith("/admin");
  });

  it("leaves the areas to the menu on a wide window", async () => {
    mockWindow.width = 800;
    await renderScreen(serves(STAFF));
    expect(await screen.findByRole("link", { name: "Component gallery" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Finance and reports" })).toBeNull();
  });

  it("links to neither trial in a production build (D-247)", async () => {
    mockTrials.shown = false;
    await renderScreen(serves(CREATIVE));
    expect(await screen.findByRole("link", { name: "What we send you" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Component gallery" })).toBeNull();
  });

  it("keeps the field notes from a client", async () => {
    await renderScreen(serves(DEMO));
    expect(await screen.findByRole("link", { name: "Component gallery" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Field notes" })).toBeNull();
  });

  it("signs out: drops the token, clears the cache and returns to sign-in", async () => {
    const queryClient = await renderScreen(serves(STAFF));
    const clear = jest.spyOn(queryClient, "clear");
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    expect(getAccessToken()).toBeNull();
    expect(clear).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows the sign-in empty state when /me is unauthenticated, and drops the refused token", async () => {
    // The token the API refuses (one that has expired) is still held until the way back to sign-in.
    setAccessToken("expired-token");
    const queryClient = await renderScreen(() =>
      Promise.resolve(jsonResponse({ error: { code: "unauthenticated", message: "x" } }, 401)),
    );
    const clear = jest.spyOn(queryClient, "clear");
    expect(await screen.findByText("Sign in to see your account")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(getAccessToken()).toBeNull();
    expect(clear).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows the offline state on a network failure", async () => {
    await renderScreen(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("shows the generic error state on a server error, and keeps sign-out in reach", async () => {
    await renderScreen(() =>
      Promise.resolve(jsonResponse({ error: { code: "internal", message: "x" } }, 500)),
    );
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(getAccessToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});

describe("AccountScreen at a desk", () => {
  const PREFERENCES: Readonly<Record<string, Route>> = {
    "/me/notification-preferences": () =>
      ok({
        topics: [
          {
            topic: "requests",
            mandatory: false,
            channels: [
              { channel: "in_app", enabled: true, locked: false },
              { channel: "email", enabled: true, locked: false },
              { channel: "whatsapp", enabled: false, locked: true },
            ],
          },
        ],
        whatsapp: null,
      }),
  };

  beforeEach(() => {
    mockWindow.width = 1440;
  });

  it("sets who they are and their plan beside what AMPM tells them", async () => {
    await renderScreen(serves(CLIENT, { ...WAITING, ...PREFERENCES }));
    expect(await screen.findByRole("header", { name: "Your account" })).toBeOnTheScreen();
    const person = within(await screen.findByTestId("person"));
    expect(person.getByText("Ananya Sharma")).toBeOnTheScreen();
    expect(person.getByText("ananya@example.com")).toBeOnTheScreen();
    const plan = within(await screen.findByTestId("account-plan"));
    expect(plan.getByText("Open until 10 January 2027")).toBeOnTheScreen();
    await fireEvent.press(plan.getByRole("link", { name: "Your plan and receipts" }));
    const topics = within(await screen.findByTestId("topics"));
    expect(topics.getByText("Your enquiries")).toBeOnTheScreen();
    expect(topics.getByText("In the app and email")).toBeOnTheScreen();
    await fireEvent.press(topics.getByRole("link", { name: "Choose what we send you" }));
    await fireEvent.press(await screen.findByRole("link", { name: "Notifications, 3" }));
    expect(mockPush.mock.calls).toEqual([
      ["/portal/plan"],
      ["/account/notification-preferences"],
      ["/account/notifications"],
    ]);
  });

  it("keeps the small print and the way out within reach", async () => {
    await renderScreen(serves(CLIENT, PREFERENCES));
    await fireEvent.press(await screen.findByRole("link", { name: "Ask for my data" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/chat/new");
    expect(screen.getByRole("link", { name: /^Privacy/ })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: /^Terms/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(getAccessToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows a team member their weddings, and no plan or request for data", async () => {
    await renderScreen(serves(STAFF, PREFERENCES));
    expect(await screen.findByTestId("weddings")).toBeOnTheScreen();
    expect(screen.queryByTestId("account-plan")).toBeNull();
    expect(screen.queryByRole("link", { name: "Ask for my data" })).toBeNull();
  });

  it("says so when a part of it cannot load, and tries that part again", async () => {
    let isUp = false;
    await renderScreen(
      serves(CLIENT, {
        "/me/notification-preferences": (init) =>
          isUp && PREFERENCES["/me/notification-preferences"]
            ? PREFERENCES["/me/notification-preferences"](init)
            : failure("internal", 500),
      }),
    );
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
    expect(screen.getByText("Ananya Sharma")).toBeOnTheScreen();
    isUp = true;
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.retry }));
    await waitFor(() => expect(screen.getByTestId("topics")).toBeOnTheScreen());
  });
});
