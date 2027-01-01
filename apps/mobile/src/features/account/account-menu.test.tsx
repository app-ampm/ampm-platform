import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { ok, renderWithApi, routedFetch } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { COUNTS } from "../wedding-requests/wedding-requests.test-utils";
import { AccountScreen } from "./account-screen";
import { insideOf } from "./place-rows";
import type * as RouterStub from "../portal/portal.test-router";

// Variables named mock* may be read inside jest.mock.
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
jest.mock("expo-router", () => {
  const stub = jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: (href) => mockReplace(href) });
  return { ...stub, useRouter: () => ({ ...stub.useRouter(), dismissTo: mockDismissTo }) };
});
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 900, scale: 2, fontScale: 1 }),
}));

/** The phone's Menu of this person, with what families asked waiting for them. */
async function renderMenu(me: MeResponse) {
  await renderWithApi(
    <AccountScreen />,
    routedFetch({
      "/me": () => ok(me),
      "/client-requests-admin/counts": () => ok(COUNTS),
      "/me/notifications/unread-count": () => ok({ unread: 3 }),
    }),
  );
  await screen.findByTestId("person");
}

/** The places among the Menu's rows, which the person's own pages follow. */
const places = () =>
  screen
    .getAllByRole("link")
    .filter(({ props }) => String(props.testID).startsWith("menu-"))
    .map((row) => String(row.props.accessibilityLabel).split(",")[0]);

beforeEach(() => {
  setAccessToken("signed-in-token");
  for (const mock of [mockPush, mockReplace, mockDismissTo]) mock.mockReset();
});

describe("the phone's Menu", () => {
  it("has the places the tabs have no room for, and the platform's settings", async () => {
    await renderMenu(withTeamLook({ roles: ["SA"] }));
    expect(places()).toEqual(["Hotels", "Vendors", "Money", "Settings"]);
    await fireEvent.press(screen.getByTestId("menu-hotels"));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/hotels-admin");
    await fireEvent.press(screen.getByTestId("menu-settings"));
    expect(mockDismissTo).toHaveBeenLastCalledWith("/admin");
  });

  it("says what waits in a place", async () => {
    await renderMenu(withTeamLook({ roles: ["VC"] }));
    expect(places()).toEqual(["Inbox", "Reports"]);
    expect(
      await screen.findByLabelText(`Inbox, Chats and Families’ requests, ${COUNTS.forYou} waiting`),
    ).toBeOnTheScreen();
  });

  it("keeps everything More had: the notices, what we send, the legal pages and the way out", async () => {
    await renderMenu(withTeamLook({ roles: ["HT"] }));
    for (const name of [/^Notifications/, /^What we send you/, /^Privacy notice/, /^Terms/]) {
      expect(screen.getByRole("link", { name })).toBeOnTheScreen();
    }
    expect(screen.getByText("Vendors isn’t part of your role.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeOnTheScreen();
    // Theirs are the Menu itself, so there is no Settings to open.
    expect(screen.queryByTestId("menu-settings")).toBeNull();
  });

  it("has no list of roles for the weddings, which the menu names", async () => {
    const membership = {
      projectId: "018f0000-0000-7000-8000-00000000d001",
      projectRole: "project_lead",
      clientSide: null,
      canViewFinance: false,
      canApprove: false,
      canReadIdentity: false,
    } as const;
    await renderMenu({ ...withTeamLook({ roles: ["PM"] }), memberships: [membership] });
    expect(screen.queryByTestId("weddings")).toBeNull();
  });

  it("has no places for someone whose tabs hold every place", async () => {
    await renderMenu(withTeamLook({ roles: ["CD"] }, { hasWeddings: false }));
    expect(places()).toEqual([]);
    expect(screen.getByRole("link", { name: /^Notifications/ })).toBeOnTheScreen();
  });
});

describe("insideOf", () => {
  const pages = (...labels: string[]) => ({
    pages: labels.map((label) => ({ label, href: "/home" as const })),
  });

  it("names a place's first pages, and nothing for a place that is one page", () => {
    expect(insideOf(pages("Reports"))).toBeUndefined();
    expect(insideOf(pages("Leads", "Client accounts"))).toBe("Leads and Client accounts");
    expect(insideOf(pages("All hotels", "Places", "Import"))).toBe("All hotels, Places and more");
  });
});
