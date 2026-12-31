import type { ReactNode } from "react";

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

beforeEach(() => {
  mockReplace.mockClear();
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
    expect(sheet.getByText("client_account")).toBeOnTheScreen();
    expect(sheet.getByText("Written")).toBeOnTheScreen();
    expect(sheet.getByText("Sent")).toBeOnTheScreen();
    // Written, sent and arrived within the same minute.
    expect(sheet.getAllByText("5 November 2026, 18:00")).toHaveLength(3);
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
