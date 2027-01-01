import type { NotificationPreferences } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { clientMe } from "../hotels/hotels.test-utils";
import { ENQUIRY_ID, notice } from "./notifications.fixtures";
import { NotificationsScreen } from "./notifications-screen";

const mockRouter = { back: jest.fn(), canGoBack: () => true, push: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const UNREAD = notice({
  id: "018f0000-0000-7000-8000-000000000a01",
  createdAt: new Date().toISOString(),
});
/** Seen, on an earlier day. */
const READ = notice({
  id: "018f0000-0000-7000-8000-000000000a02",
  templateKey: "subscription.activated",
  entityType: "user",
  status: "read",
});

const PREFERENCES: NotificationPreferences = {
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
};

const inbox =
  (...items: readonly unknown[]): Route =>
  () =>
    ok({ items, nextCursor: null });

/** The inbox API: the list, the count, and a record of the marks asked for, which the list then shows. */
function inboxApi(
  marks: string[],
  list: Route = (init) =>
    inbox(marks.length > 0 ? { ...UNREAD, status: "read" } : UNREAD, READ)(init),
) {
  const mark =
    (path: string): Route =>
    () => {
      marks.push(path);
      return ok({ marked: 1 });
    };
  return routedFetch({
    "/me/notifications": list,
    "/me/notifications/unread-count": () => ok({ unread: marks.length > 0 ? 0 : 1 }),
    [`/me/notifications/${UNREAD.id}/read`]: mark(`${UNREAD.id}/read`),
    "/me/notifications/read-all": mark("read-all"),
    "/me/notification-preferences": () => ok(PREFERENCES),
  });
}

beforeEach(() => {
  mockRouter.back.mockReset();
  mockRouter.push.mockReset();
  setAccessToken("signed-in-token");
  mockWindow.width = 390;
});

describe("NotificationsScreen", () => {
  it("puts today's first, what is not seen said as unread, then the rest", async () => {
    await renderWithApi(<NotificationsScreen />, inboxApi([]));
    expect(await screen.findByText("News about your enquiry")).toBeOnTheScreen();
    expect(screen.getByText("Your plan is active")).toBeOnTheScreen();
    expect(await screen.findByText("One is new")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Earlier" })).toBeOnTheScreen();
    // Never by its colour alone.
    expect(screen.getByLabelText(/^Unread\. News about your enquiry\./)).toBeOnTheScreen();
    expect(screen.getAllByTestId("unread-dot")).toHaveLength(1);
    expect(screen.getByLabelText(/^Your plan is active\./)).toBeOnTheScreen();
  });

  it("has the way back to the account at a desk", async () => {
    mockWindow.width = 1440;
    await renderWithApi(<NotificationsScreen />, inboxApi([]));
    expect(await screen.findByText("News about your enquiry")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Your account" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("says what AMPM tells them about and how, and opens the choice of it", async () => {
    await renderWithApi(<NotificationsScreen />, inboxApi([]));
    const topics = within(await screen.findByTestId("topics"));
    expect(topics.getByText("Your enquiries")).toBeOnTheScreen();
    expect(topics.getByText("In the app and email")).toBeOnTheScreen();
    await fireEvent.press(topics.getByRole("link", { name: "Choose what we send you" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/account/notification-preferences");
  });

  it("marks a notice read as it opens its subject", async () => {
    const marks: string[] = [];
    await renderWithApi(<NotificationsScreen />, inboxApi(marks));
    await fireEvent.press(await screen.findByTestId(`notice-${UNREAD.id}`));
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
    await waitFor(() => expect(marks).toEqual([`${UNREAD.id}/read`]));
  });

  it("marks everything read, and the action goes once nothing is unread", async () => {
    const marks: string[] = [];
    await renderWithApi(<NotificationsScreen />, inboxApi(marks));
    await fireEvent.press(await screen.findByTestId("notices-mark-all"));
    await waitFor(() => expect(marks).toEqual(["read-all"]));
    await waitFor(() => expect(screen.queryByTestId("notices-mark-all")).toBeNull());
    expect(screen.getByText("You’ve seen them all")).toBeOnTheScreen();
  });

  it("can still clear what is unread further down than what has loaded", async () => {
    const marks: string[] = [];
    await renderWithApi(<NotificationsScreen />, inboxApi(marks, inbox(READ)));
    await fireEvent.press(await screen.findByTestId("notices-mark-all"));
    await waitFor(() => expect(marks).toEqual(["read-all"]));
    await waitFor(() => expect(screen.queryByTestId("notices-mark-all")).toBeNull());
  });

  it("says so when there is nothing yet", async () => {
    await renderWithApi(<NotificationsScreen />, inboxApi([], inbox()));
    expect(await screen.findByText("Nothing new yet")).toBeOnTheScreen();
  });

  it("shows what is not seen yet alone, or one kind, and says when there is none", async () => {
    const asked: string[] = [];
    const api = routedFetch({
      "/me": () => ok(clientMe([])),
      "/me/notifications": inbox(UNREAD, READ),
      "/me/notifications/unread-count": () => ok({ unread: 1 }),
    });
    await renderWithApi(<NotificationsScreen />, (input, init) => {
      const address = String(input);
      if (address.includes("topic=plan")) return Promise.resolve(inbox()(init));
      asked.push(address);
      return api(input, init);
    });
    await fireEvent.press(await screen.findByTestId("notices-pick"));
    await fireEvent.press(await screen.findByTestId("notices-pick-option-unread"));
    await waitFor(() =>
      expect(asked.some((address) => address.endsWith("?limit=30&unread=true"))).toBe(true),
    );
    await fireEvent.press(await screen.findByTestId("notices-pick"));
    await fireEvent.press(await screen.findByTestId("notices-pick-option-plan"));
    expect(await screen.findByText("Nothing of this kind")).toBeOnTheScreen();
    // The way back to everything stays.
    expect(screen.getByTestId("notices-pick")).toBeOnTheScreen();
  });

  it("offers to mark all read over everything, not over one kind, whose others would go too", async () => {
    await renderWithApi(
      <NotificationsScreen />,
      routedFetch({
        "/me": () => ok(clientMe([])),
        "/me/notifications": inbox(UNREAD, READ),
        "/me/notifications/unread-count": () => ok({ unread: 8 }),
      }),
    );
    expect(await screen.findByText("Eight are new")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("notices-pick"));
    await fireEvent.press(await screen.findByTestId("notices-pick-option-plan"));
    await waitFor(() => expect(screen.queryByTestId("notices-mark-all")).toBeNull());
  });

  it("offers a retry when the inbox cannot load", async () => {
    await renderWithApi(
      <NotificationsScreen />,
      inboxApi([], () => failure("internal", 500)),
    );
    expect(await screen.findByText(uiCopy.retry)).toBeOnTheScreen();
  });
});
