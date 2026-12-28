import type { ReactNode } from "react";
import { Text } from "react-native";

import type { StaffUserView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { StaffUsersScreen } from "./staff-users-screen";
import {
  SECOND_STAFF_USER_ID,
  STAFF_USER_ID,
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffUserFixture,
  type FetchFn,
} from "./admin.test-utils";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    dismissTo: mockDismissTo,
    replace: mockReplace,
    push: mockPush,
  }),
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

/** An active Super Admin and a Sales person whose account is off and who never set up a code. */
function directory(): StaffUserView[] {
  return [
    staffUserFixture(),
    staffUserFixture({
      id: SECOND_STAFF_USER_ID,
      name: "Imran Qureshi",
      email: "imran@example.com",
      status: "disabled",
      mfaEnabled: false,
      roles: ["sales"],
      lastLoginAt: null,
    }),
  ];
}

const usersFetch = (items: StaffUserView[], nextCursor: string | null = null): FetchFn =>
  routedFetch({
    "/admin/staff-users": () => ok({ items, nextCursor }),
    "/me": () => ok(meFixture()),
  });

async function renderList(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<StaffUsersScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
  mockReplace.mockClear();
  mockDismissTo.mockClear();
});

describe("StaffUsersScreen", () => {
  it("shows skeleton rows while the directory loads", async () => {
    await renderList(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("staff-users-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "People" })).toBeOnTheScreen();
  });

  it("lists each person with their roles and when they were last here, and counts them", async () => {
    await renderList(usersFetch(directory()));
    expect(await screen.findByText("Eva Menon")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "2 people" })).toBeOnTheScreen();
    const sa = within(screen.getByTestId(`staff-user-row-${STAFF_USER_ID}`));
    expect(sa.getByText("Super Admin")).toBeOnTheScreen();
    expect(sa.getByText("Last here: 2 Nov, 14:00")).toBeOnTheScreen();
    // Nothing about this account needs a look, so its row carries no chip.
    expect(sa.queryByText(/Code|Active/)).toBeNull();
    const sales = within(screen.getByTestId(`staff-user-row-${SECOND_STAFF_USER_ID}`));
    expect(sales.getByText(/Sales \/ Relationship Manager/)).toBeOnTheScreen();
    expect(sales.getByText("Turned off")).toBeOnTheScreen();
    expect(sales.getByText("Last here: Never")).toBeOnTheScreen();
  });

  it("marks someone who still has to set up their code", async () => {
    await renderList(usersFetch([staffUserFixture({ mfaEnabled: false })]));
    expect(await screen.findByText("Code: Not set up")).toBeOnTheScreen();
  });

  it("gives a colleague's email where the server says nothing of when they were here", async () => {
    const { mfaEnabled: _code, lastLoginAt: _last, ...colleague } = staffUserFixture();
    await renderList(usersFetch([colleague]));
    expect(await screen.findByText("eva@example.com")).toBeOnTheScreen();
    expect(screen.queryByText(/Last here|Code/)).toBeNull();
  });

  it("does not count people while more of them wait, and says how many these are", async () => {
    await renderList(usersFetch(directory(), SECOND_STAFF_USER_ID));
    expect(await screen.findByText("These are the newest 2 people.")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "People" })).toBeOnTheScreen();
  });

  it("narrows the list to the words typed, and says when nobody has them", async () => {
    await renderList(usersFetch(directory()));
    await screen.findByText("Eva Menon");
    await fireEvent.changeText(screen.getByTestId("staff-users-search"), "imran");
    await waitFor(() => expect(screen.queryByText("Eva Menon")).toBeNull());
    expect(screen.getByText("Imran Qureshi")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("staff-users-search"), "nobody");
    expect(await screen.findByText("Nobody by that name")).toBeOnTheScreen();
  });

  it("goes back to the list of settings", async () => {
    await renderList(usersFetch(directory()));
    await fireEvent.press(await screen.findByRole("button", { name: "All settings" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/admin");
  });

  it("opens a staff user's record from their row", async () => {
    await renderList(usersFetch(directory()));
    await fireEvent.press(await screen.findByTestId(`staff-user-row-${SECOND_STAFF_USER_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/admin/users/[userId]",
      params: { userId: SECOND_STAFF_USER_ID },
    });
  });

  it("keeps the app's tab bar", async () => {
    await renderList(usersFetch(directory()), <Text testID="app-tab-bar">Tabs</Text>);
    expect(await screen.findByText("Eva Menon")).toBeOnTheScreen();
    expect(screen.getByTestId("app-tab-bar")).toBeOnTheScreen();
  });

  it("says how to add the team when there are no staff users", async () => {
    await renderList(usersFetch([]));
    expect(await screen.findByText("Nobody here yet")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderList(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("shows the error state with a retry when the API fails", async () => {
    await renderList(routedFetch({ "/admin/staff-users": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderList(routedFetch({ "/admin/staff-users": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to see your team")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});

describe("StaffUsersScreen inviting", () => {
  it("invites someone and says so", async () => {
    const fetchImpl: FetchFn = routedFetch({
      "/admin/staff-users": (init) =>
        init?.method === "POST"
          ? ok(staffUserFixture({ status: "invited", email: "noor@example.com" }))
          : ok({ items: directory(), nextCursor: null }),
      "/me": () => ok(meFixture()),
    });
    await renderList(fetchImpl);
    await fireEvent.press(await screen.findByTestId("invite-staff-open"));
    await fireEvent.changeText(screen.getByPlaceholderText("e.g. Eva Menon"), "Noor Khan");
    await fireEvent.changeText(
      screen.getByPlaceholderText("e.g. eva@example.com"),
      "noor@example.com",
    );
    await fireEvent.press(screen.getByTestId("invite-staff-submit"));
    expect(await screen.findByText("Invite sent to noor@example.com")).toBeOnTheScreen();
  });

  it("says whose invite never arrived, and sends it again (D-277)", async () => {
    const noor = { status: "invited", name: "Noor Khan", email: "noor@example.con" } as const;
    await renderList(
      routedFetch({
        "/admin/staff-users": () =>
          ok({ items: [staffUserFixture({ ...noor, inviteFailed: true })], nextCursor: null }),
        [`/admin/staff-users/${STAFF_USER_ID}/reinvite`]: () => ok(staffUserFixture(noor)),
        "/me": () => ok(meFixture()),
      }),
    );
    expect(
      await screen.findByText(
        "The invite to noor@example.con didn’t arrive. Check the address, then send it again.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Invite didn’t arrive")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`invited-resend-${STAFF_USER_ID}`));
    expect(await screen.findByText("Invite sent to noor@example.con")).toBeOnTheScreen();
  });

  it("blocks the invite until a name and a valid email are given", async () => {
    await renderList(usersFetch(directory()));
    await fireEvent.press(await screen.findByTestId("invite-staff-open"));
    await fireEvent.press(screen.getByTestId("invite-staff-submit"));
    expect(await screen.findByText("Enter their name")).toBeOnTheScreen();
    expect(screen.getByText("Enter an email address that works")).toBeOnTheScreen();
  });

  it("names an email the team already uses", async () => {
    await renderList(
      routedFetch({
        "/admin/staff-users": (init) =>
          init?.method === "POST"
            ? failure("conflict", 409)
            : ok({ items: directory(), nextCursor: null }),
        "/me": () => ok(meFixture()),
      }),
    );
    await fireEvent.press(await screen.findByTestId("invite-staff-open"));
    await fireEvent.changeText(screen.getByTestId("invite-name"), "Noor Khan");
    await fireEvent.changeText(screen.getByTestId("invite-email"), "eva@example.com");
    await fireEvent.press(screen.getByTestId("invite-staff-submit"));
    expect(await screen.findByText("Someone already uses that email")).toBeOnTheScreen();
  });
});

describe("StaffUsersScreen for a colleague who can't change people", () => {
  it("lists the team without the invite or what to do when someone leaves", async () => {
    await renderList(
      routedFetch({
        "/admin/staff-users": () =>
          ok({
            items: [...directory(), staffUserFixture({ status: "invited" })],
            nextCursor: null,
          }),
        "/me": () => ok(meFixture(["PM"])),
      }),
    );
    expect(await screen.findByText("Imran Qureshi")).toBeOnTheScreen();
    expect(screen.queryByTestId("invite-staff-open")).toBeNull();
    expect(screen.queryByTestId("staff-invites")).toBeNull();
    expect(screen.queryByText("When someone leaves")).toBeNull();
  });
});

describe("StaffUsersScreen waiting for people", () => {
  const INVITED_ID = "018f0000-0000-7000-8000-0000000005a3";
  const invited = staffUserFixture({
    id: INVITED_ID,
    name: "Noor Khan",
    email: "noor@example.com",
    status: "invited",
    mfaEnabled: false,
    lastLoginAt: null,
  });

  it("names whoever has not signed in yet, and sends their invite again", async () => {
    await renderList(
      routedFetch({
        "/admin/staff-users": () => ok({ items: [...directory(), invited], nextCursor: null }),
        [`/admin/staff-users/${INVITED_ID}/reinvite`]: () => ok(invited),
        "/me": () => ok(meFixture()),
      }),
    );
    const panel = within(await screen.findByTestId("staff-invites"));
    expect(panel.getByText("Waiting for one person")).toBeOnTheScreen();
    expect(panel.getByText("Invited 1 Oct, hasn’t signed in yet")).toBeOnTheScreen();
    await fireEvent.press(panel.getByTestId(`invited-resend-${INVITED_ID}`));
    expect(await screen.findByText("Invite sent to noor@example.com")).toBeOnTheScreen();
  });

  it("opens their page to change what they will be able to open", async () => {
    await renderList(usersFetch([invited]));
    await fireEvent.press(await screen.findByTestId(`invited-role-${INVITED_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/admin/users/[userId]",
      params: { userId: INVITED_ID },
    });
  });

  it("shows no such card once everyone has signed in", async () => {
    await renderList(usersFetch(directory()));
    await screen.findByText("Eva Menon");
    expect(screen.queryByTestId("staff-invites")).toBeNull();
    expect(screen.getByText("When someone leaves")).toBeOnTheScreen();
  });
});
