import type { ReactNode } from "react";
import { Platform } from "react-native";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { NotificationsLogScreen } from "./notifications-log-screen";
import {
  failure,
  notificationFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./admin.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: mockReplace, push: jest.fn() }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const notificationsFetch = (
  items = [notificationFixture()],
  nextCursor: string | null = null,
): FetchFn => routedFetch({ "/notifications": () => ok({ items, nextCursor }) });

async function renderLog(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<NotificationsLogScreen tabBar={tabBar} />, fetchImpl);
}

const { OS } = Platform;
beforeEach(() => {
  mockReplace.mockClear();
});
afterEach(() => {
  Platform.OS = OS;
});

describe("NotificationsLogScreen", () => {
  it("shows skeletons while the log loads", async () => {
    await renderLog(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("notifications-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Sent messages" })).toBeOnTheScreen();
  });

  it("lists what was sent, how it went and whether it arrived", async () => {
    await renderLog(notificationsFetch());
    expect(await screen.findByText("Invite to a client")).toBeOnTheScreen();
    expect(screen.getByText("Email")).toBeOnTheScreen();
    expect(screen.getByText("Arrived")).toBeOnTheScreen();
    expect(screen.queryByText(/^These are the newest/)).toBeNull();
  });

  it("says how many these are while there are more", async () => {
    await renderLog(notificationsFetch([notificationFixture()], "next-cursor"));
    expect(await screen.findByText("These are the newest 1.")).toBeOnTheScreen();
  });

  it("opens a message's full record from its row", async () => {
    await renderLog(notificationsFetch());
    await fireEvent.press(await screen.findByLabelText(/^Invite to a client, Email/));
    const sheet = within(await screen.findByTestId("notification-detail-content"));
    expect(sheet.getByText("When you invite a client to the app")).toBeOnTheScreen();
    expect(sheet.getByText("Client account")).toBeOnTheScreen();
    // What AMPM numbers its records by says nothing to a person.
    expect(sheet.queryByText(/[0-9a-f]{8}-[0-9a-f]{4}-/)).toBeNull();
    expect(sheet.getByText("Written")).toBeOnTheScreen();
    expect(sheet.getByText("Sent")).toBeOnTheScreen();
    // Written, sent and arrived within the same minute.
    expect(sheet.getAllByText("5 November 2026, 18:00")).toHaveLength(3);
  });

  it("opens a message beside the list where a browser has room, the newest until then", async () => {
    Platform.OS = "web";
    const failed = notificationFixture({
      id: "018f0000-0000-7000-8000-0000000008a2",
      templateKey: "staff.invite",
      status: "failed",
    });
    await renderLog(notificationsFetch([notificationFixture(), failed]));
    await screen.findByTestId("notifications-table");
    const panel = () => within(screen.getByTestId("notification-panel"));
    expect(panel().getByText("Invite to a client")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`notification-row-${failed.id}`));
    expect(panel().getByText("Not sent")).toBeOnTheScreen();
    expect(screen.queryByTestId("notification-detail-content")).toBeNull();
  });

  it("says when nothing has been sent", async () => {
    await renderLog(notificationsFetch([]));
    expect(await screen.findByText("Nothing sent yet")).toBeOnTheScreen();
  });

  it("shows the error state when the API fails", async () => {
    await renderLog(routedFetch({ "/notifications": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderLog(routedFetch({ "/notifications": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to see the sent messages")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});
