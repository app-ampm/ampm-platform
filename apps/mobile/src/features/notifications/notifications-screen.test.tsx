import { uiCopy } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { ENQUIRY_ID, notice } from "./notifications.fixtures";
import { NotificationsScreen } from "./notifications-screen";

const mockRouter = { back: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

// Dated now, so it falls under "Today" whatever day the test runs.
const UNREAD = notice({
  id: "018f0000-0000-7000-8000-000000000a01",
  createdAt: new Date().toISOString(),
});
const READ = notice({
  id: "018f0000-0000-7000-8000-000000000a02",
  templateKey: "subscription.activated",
  entityType: "user",
  status: "read",
});

/** The inbox API: the list, the count, and a record of the marks asked for. */
function inboxApi(
  marks: string[],
  list: Route = () => ok({ items: [UNREAD, READ], nextCursor: null }),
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
  });
}

beforeEach(() => {
  mockRouter.back.mockReset();
  mockRouter.push.mockReset();
  setAccessToken("signed-in-token");
});

describe("NotificationsScreen", () => {
  it("lists the notices by day, the unread one marked New", async () => {
    await renderWithApi(<NotificationsScreen />, inboxApi([]));
    expect(await screen.findByText("Your hotel request has an update")).toBeOnTheScreen();
    expect(screen.getByText("Your plan is active")).toBeOnTheScreen();
    expect(screen.getAllByText("New")).toHaveLength(1);
    expect(screen.getByText("Today")).toBeOnTheScreen();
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
  });

  it("says so when there is nothing yet", async () => {
    await renderWithApi(
      <NotificationsScreen />,
      inboxApi([], () => ok({ items: [], nextCursor: null })),
    );
    expect(await screen.findByText("No notifications yet")).toBeOnTheScreen();
  });

  it("offers a retry when the inbox cannot load", async () => {
    await renderWithApi(
      <NotificationsScreen />,
      inboxApi([], () => failure("internal", 500)),
    );
    expect(await screen.findByText(uiCopy.retry)).toBeOnTheScreen();
  });
});
