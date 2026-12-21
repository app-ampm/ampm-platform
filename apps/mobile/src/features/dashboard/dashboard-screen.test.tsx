import type { ReactNode } from "react";

import type { MeResponse, StaffDashboard } from "@ampm/core";

import { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { conversation } from "../chat/chat.fixtures";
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

function api(me: MeResponse, data: StaffDashboard): FetchFn {
  return routedFetch({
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
