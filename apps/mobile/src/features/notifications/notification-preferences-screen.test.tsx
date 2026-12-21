import { WHATSAPP_CONSENT_NOTICE, type NotificationPreferences } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { setAccessToken } from "@/lib/session";

import { failure, jsonResponse, ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { NotificationPreferencesScreen } from "./notification-preferences-screen";

jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));

const OPT_IN_AT = "2026-12-16T10:00:00.000Z";

/** A client's preferences: the plan locked on, enquiries on in the app and by email, WhatsApp waiting. */
function clientView(overrides: Partial<NotificationPreferences> = {}): NotificationPreferences {
  return {
    topics: [
      {
        topic: "plan",
        mandatory: true,
        channels: [{ channel: "in_app", enabled: true, locked: true }],
      },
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
    whatsapp: { optedIn: false, consentVersion: null, optedInAt: null, hasMobile: true },
    ...overrides,
  };
}

/** The view with enquiries by email turned off. */
function emailOff(): NotificationPreferences {
  const view = clientView();
  return {
    ...view,
    topics: view.topics.map((topic) =>
      topic.topic === "requests"
        ? {
            ...topic,
            channels: topic.channels.map((c) =>
              c.channel === "email" ? { ...c, enabled: false } : c,
            ),
          }
        : topic,
    ),
  };
}

interface Sent {
  readonly path: string;
  readonly method: string | undefined;
  readonly body: unknown;
}

/** The preferences API: the view, each change answered by `answer`, every change recorded. */
function api(view: NotificationPreferences, sent: Sent[], answer: Route = () => ok(view)) {
  const record =
    (path: string): Route =>
    (init) => {
      sent.push({
        path,
        method: init?.method,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return answer(init);
    };
  return routedFetch({
    "/me/notification-preferences": () => ok(view),
    "/me/notification-preferences/requests": record("requests"),
    "/me/notification-preferences/plan": record("plan"),
    "/me/whatsapp-opt-in": record("whatsapp-opt-in"),
  });
}

const switchOf = (name: string) => screen.getByRole("switch", { name });

beforeEach(() => setAccessToken("signed-in-token"));

describe("NotificationPreferencesScreen", () => {
  it("lists each topic's channels, the plan locked on and WhatsApp waiting for the opt-in", async () => {
    await renderWithApi(<NotificationPreferencesScreen />, api(clientView(), []));
    expect(await screen.findByText("Your plan")).toBeOnTheScreen();
    expect(switchOf("Your plan: In the app")).toBeChecked();
    expect(switchOf("Your plan: In the app")).toBeDisabled();
    expect(screen.getByText("Always on, so we can reach you about it.")).toBeOnTheScreen();
    expect(switchOf("Your enquiries: Email")).toBeChecked();
    expect(switchOf("Your enquiries: WhatsApp")).toBeDisabled();
    expect(screen.getByText("Say yes to WhatsApp on this page first.")).toBeOnTheScreen();
    expect(screen.getByTestId("whatsapp-notice")).toHaveTextContent(WHATSAPP_CONSENT_NOTICE.text);
  });

  it("saves a switch at once and shows what the server kept", async () => {
    const sent: Sent[] = [];
    await renderWithApi(
      <NotificationPreferencesScreen />,
      api(clientView(), sent, () => ok(emailOff())),
    );
    await fireEvent.press(await screen.findByTestId("topic-requests-email"));
    await waitFor(() => expect(switchOf("Your enquiries: Email")).not.toBeChecked());
    expect(sent).toEqual([
      { path: "requests", method: "PUT", body: { channel: "email", enabled: false } },
    ]);
  });

  it("says why the server refused a change", async () => {
    const refused: Route = () =>
      jsonResponse(
        { error: { code: "conflict", message: "These notices cannot be turned off" } },
        409,
      );
    await renderWithApi(<NotificationPreferencesScreen />, api(clientView(), [], refused));
    await fireEvent.press(await screen.findByTestId("topic-requests-in_app"));
    expect(await screen.findByText("These notices cannot be turned off")).toBeOnTheScreen();
  });

  it("opts in to WhatsApp under the notice shown, then offers the way out", async () => {
    const sent: Sent[] = [];
    const opted = clientView({
      whatsapp: {
        optedIn: true,
        consentVersion: WHATSAPP_CONSENT_NOTICE.version,
        optedInAt: OPT_IN_AT,
        hasMobile: true,
      },
    });
    await renderWithApi(
      <NotificationPreferencesScreen />,
      api(clientView(), sent, () => ok(opted)),
    );
    await fireEvent.press(await screen.findByTestId("whatsapp-opt-in"));
    expect(await screen.findByTestId("whatsapp-opt-out")).toBeOnTheScreen();
    expect(sent).toEqual([
      {
        path: "whatsapp-opt-in",
        method: "PUT",
        body: { noticeVersion: WHATSAPP_CONSENT_NOTICE.version },
      },
    ]);
  });

  it("explains WhatsApp needs a mobile on the account", async () => {
    const noMobile = clientView({
      whatsapp: { optedIn: false, consentVersion: null, optedInAt: null, hasMobile: false },
    });
    await renderWithApi(<NotificationPreferencesScreen />, api(noMobile, []));
    expect(await screen.findByTestId("whatsapp-no-mobile")).toBeOnTheScreen();
    expect(screen.queryByTestId("whatsapp-opt-in")).toBeNull();
  });

  it("shows the team its topics and no WhatsApp at all", async () => {
    const staff: NotificationPreferences = {
      topics: [
        {
          topic: "leads",
          mandatory: false,
          channels: [{ channel: "in_app", enabled: true, locked: false }],
        },
      ],
      whatsapp: null,
    };
    await renderWithApi(<NotificationPreferencesScreen />, api(staff, []));
    expect(await screen.findByText("Leads and demos")).toBeOnTheScreen();
    expect(screen.queryByTestId("whatsapp-card")).toBeNull();
  });

  it("offers a retry when the preferences cannot load", async () => {
    await renderWithApi(
      <NotificationPreferencesScreen />,
      routedFetch({ "/me/notification-preferences": () => failure("internal", 500) }),
    );
    expect(await screen.findByText(uiCopy.retry)).toBeOnTheScreen();
  });
});
