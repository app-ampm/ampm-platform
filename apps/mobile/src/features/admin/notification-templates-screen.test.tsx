import type { ReactNode } from "react";

import type { MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { NotificationTemplatesScreen } from "./notification-templates-screen";
import {
  failure,
  meFixture,
  notificationTemplatesConfig,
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

const CONFIG_PATH = "/admin/configurations/notification.templates";

const templatesFetch = (
  config = notificationTemplatesConfig(),
  me: MeResponse = meFixture(),
): FetchFn => routedFetch({ [CONFIG_PATH]: () => ok(config), "/me": () => ok(me) });

async function renderScreen(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<NotificationTemplatesScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  mockWindow.width = 1280;
  mockReplace.mockClear();
});

describe("NotificationTemplatesScreen", () => {
  it("shows skeletons while the templates load", async () => {
    await renderScreen(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("notification-templates-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Messages we send" })).toBeOnTheScreen();
  });

  it("lists each message with how it goes out and when, and counts them by group", async () => {
    await renderScreen(templatesFetch());
    const list = within(await screen.findByTestId("notification-templates-table"));
    expect(list.getByText("Invite to the team")).toBeOnTheScreen();
    expect(list.getByText("Email. When you invite a colleague")).toBeOnTheScreen();
    // A message the list of names does not know still reads, from its own key.
    expect(list.getByText("Booking reminder")).toBeOnTheScreen();
    expect(list.getByText("Text message and phone alert")).toBeOnTheScreen();
    expect(within(screen.getByTestId("template-area-all")).getByText("2")).toBeOnTheScreen();
    // No plan message in these, so there is no group for them.
    expect(screen.queryByTestId("template-area-plans")).toBeNull();
  });

  it("narrows the list to one group", async () => {
    await renderScreen(templatesFetch());
    await fireEvent.press(await screen.findByTestId("template-area-accounts"));
    expect(screen.getByTestId("template-row-staff.invite")).toBeOnTheScreen();
    expect(screen.queryByTestId("template-row-booking.reminder")).toBeNull();
  });

  it("shows the first message beside the list, and the one pressed after that", async () => {
    await renderScreen(templatesFetch());
    const open = () => within(screen.getByTestId("notification-template-detail"));
    await screen.findByTestId("notification-templates-table");
    expect(open().getByRole("header", { name: "Booking reminder" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("template-row-staff.invite"));
    expect(open().getByRole("header", { name: "Invite to the team" })).toBeOnTheScreen();
  });

  it("switches between the ways one message goes out", async () => {
    await renderScreen(templatesFetch());
    await fireEvent.press(await screen.findByTestId("template-row-booking.reminder"));
    expect(screen.getByText("Your site visit is on [date].")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Phone alert" }));
    expect(screen.getByText("Tomorrow at [time].")).toBeOnTheScreen();
  });

  it("shows what a message says, and what AMPM fills in", async () => {
    await renderScreen(templatesFetch());
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    expect(await screen.findByText("Your AMPM invitation")).toBeOnTheScreen();
    expect(screen.getByText("Hi [name], activate at [activation link].")).toBeOnTheScreen();
    expect(screen.getByText("AMPM fills in")).toBeOnTheScreen();
    expect(screen.getByText("activation link")).toBeOnTheScreen();
    // The email's page stays folded away until somebody asks for it.
    expect(screen.queryByText(/<p>/)).toBeNull();
    await fireEvent.press(screen.getByTestId("template-html"));
    expect(screen.getByText(/^<p>Hi \{\{name\}\}/)).toBeOnTheScreen();
  });

  it("says when there are no messages yet", async () => {
    await renderScreen(templatesFetch({ key: "notification.templates", value: {} }));
    expect(await screen.findByText("No messages yet")).toBeOnTheScreen();
  });

  it("shows the error state when the API fails", async () => {
    await renderScreen(routedFetch({ [CONFIG_PATH]: () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderScreen(routedFetch({ [CONFIG_PATH]: () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to see the messages")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("lets a Super Admin change the words", async () => {
    await renderScreen(templatesFetch());
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    await fireEvent.press(await screen.findByTestId("notification-template-edit-open"));
    expect(await screen.findByTestId("template-field-email-subject")).toBeOnTheScreen();
    expect(screen.getByTestId("notification-template-edit-submit")).toBeOnTheScreen();
  });

  it("lets Finance read a message, with no way to change it", async () => {
    await renderScreen(templatesFetch(notificationTemplatesConfig(), meFixture(["FA"])));
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    expect(await screen.findByText("Your AMPM invitation")).toBeOnTheScreen();
    expect(screen.queryByTestId("notification-template-edit-open")).toBeNull();
  });

  it("refreshes the templates after a Super Admin saves an edit", async () => {
    let getHits = 0;
    const fetchImpl = routedFetch({
      [CONFIG_PATH]: (init) => {
        if (init?.method === "PUT") return ok(notificationTemplatesConfig());
        getHits += 1;
        return ok(notificationTemplatesConfig());
      },
      "/me": () => ok(meFixture()),
    });
    await renderScreen(fetchImpl);
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    await fireEvent.press(await screen.findByTestId("notification-template-edit-open"));
    await fireEvent.changeText(
      await screen.findByTestId("template-field-email-subject"),
      "Welcome",
    );
    const before = getHits;
    await fireEvent.press(screen.getByTestId("notification-template-edit-submit"));
    expect(await screen.findByText("Message saved")).toBeOnTheScreen();
    // Saving invalidates the templates query, so the active list refetches.
    await waitFor(() => expect(getHits).toBeGreaterThan(before));
  });

  it("opens a message on a sheet where there is no room beside the list", async () => {
    mockWindow.width = 390;
    await renderScreen(templatesFetch());
    await screen.findByTestId("notification-templates-table");
    expect(screen.queryByTestId("notification-template-detail-content")).toBeNull();
    await fireEvent.press(screen.getByTestId("template-row-staff.invite"));
    const sheet = within(await screen.findByTestId("notification-template-detail-content"));
    expect(sheet.getByText("Your AMPM invitation")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("notification-template-edit-open"));
    // The message gives way to its editor.
    expect(await screen.findByTestId("template-field-email-subject")).toBeOnTheScreen();
    expect(screen.queryByTestId("notification-template-detail-content")).toBeNull();
  });
});
