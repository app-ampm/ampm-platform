import type { ReactNode } from "react";

import type { MeResponse, StaffDashboard } from "@ampm/core";

import { ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { conversation } from "../chat/chat.fixtures";
import { DashboardScreen } from "./dashboard-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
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
  it("shows a Super Admin every card, gold on the overdue chats, and opens each filtered list", async () => {
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["SA"]), DATA));
    const chat = await screen.findByTestId("dashboard-card-chat");
    expect(screen.getByTestId("dashboard-card-leads")).toBeOnTheScreen();
    expect(screen.getByTestId("dashboard-card-enquiries")).toBeOnTheScreen();
    expect(screen.getByTestId("dashboard-card-subscriptions")).toBeOnTheScreen();
    expect(chat.props.accessibilityLabel).toBe("Unanswered chats: 1, 1 past 15 min. Open the list");
    await fireEvent.press(screen.getByTestId("dashboard-card-enquiries"));
    expect(mockPush).toHaveBeenCalledWith("/enquiries?stage=waiting");
    await fireEvent.press(screen.getByTestId("dashboard-card-subscriptions"));
    expect(mockPush).toHaveBeenCalledWith("/finance?tab=expiring");
    expect(screen.getByText("3 hotels have stale rates")).toBeOnTheScreen();
    expect(screen.getByText("Nisha & Arjun")).toBeOnTheScreen();
  });

  it("greets the person by their first name", async () => {
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["FA"]), DATA));
    expect(
      await screen.findByText(/^Good (morning|afternoon|evening), Farah\.$/),
    ).toBeOnTheScreen();
  });

  it("shows Finance its cards and no hotel panel, which its areas do not include", async () => {
    const finance = { ...DATA, leads: null };
    await renderWithApi(<DashboardScreen />, api(staffMeFixture(["FA"]), finance));
    expect(await screen.findByTestId("dashboard-card-subscriptions")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-card-leads")).toBeNull();
    expect(screen.queryByTestId("dashboard-hotels")).toBeNull();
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
