import type { SubscriptionHistoryEntry } from "@ampm/core";

import type * as RouterStub from "../portal/portal.test-router";

import {
  ACCOUNT_ID,
  accountDetailViewFixture,
  failure,
  ok,
  paymentFinanceViewFixture,
  planPublicViewFixture,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  SUBSCRIPTION_ID,
  subscriptionViewFixture,
} from "@/features/accounts/accounts.test-utils";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { SubscriptionDetailScreen } from "./subscription-detail-screen";

jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
);

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

type Roles = ReturnType<typeof staffMeFixture>["roles"];

const PAUSED: SubscriptionHistoryEntry = {
  id: "018f0000-0000-7000-8000-0000000f0001",
  occurredAt: "2027-01-10T09:00:00.000Z",
  kind: "status",
  by: "staff",
  actorName: "Farah Finance",
  fromStatus: "active",
  toStatus: "suspended",
  reason: "Cheque bounced",
  endsAt: null,
};

interface Sent {
  path?: string;
  body?: unknown;
}

function detailFetch(roles: Roles, status: "active" | "suspended", sent: Sent = {}) {
  const subscription = subscriptionViewFixture({
    status,
    startsAt: "2027-01-01T00:00:00.000Z",
    endsAt: "2027-06-01T00:00:00.000Z",
    activationSource: "manual",
  });
  const answer = (path: string) => (init?: RequestInit) => {
    sent.path = path;
    sent.body = JSON.parse(String(init?.body ?? "{}"));
    return ok(subscription);
  };
  return routedFetch({
    [`/crm/subscriptions/${SUBSCRIPTION_ID}`]: () => ok(subscription),
    [`/crm/subscriptions/${SUBSCRIPTION_ID}/history`]: () => ok({ items: [PAUSED] }),
    // The server refuses Finance the account itself; its standing is all they get (D-267).
    [`/crm/accounts/${ACCOUNT_ID}`]: () =>
      roles.includes("FA") ? failure("not_found", 404) : ok(accountDetailViewFixture()),
    [`/crm/accounts/${ACCOUNT_ID}/standing`]: () =>
      ok({
        id: ACCOUNT_ID,
        name: "Riya & Arjun",
        status: "active",
        isDemo: false,
        suspendedAt: null,
        suspendReason: null,
      }),
    "/crm/plans": () => ok({ items: [planPublicViewFixture()] }),
    "/crm/payments": () => ok({ items: [paymentFinanceViewFixture()], nextCursor: null }),
    "/me": () => ok(staffMeFixture(roles)),
    [`/crm/subscriptions/${SUBSCRIPTION_ID}/suspend`]: answer("suspend"),
    [`/crm/subscriptions/${SUBSCRIPTION_ID}/extend`]: answer("extend"),
  });
}

describe("SubscriptionDetailScreen (TW-14)", () => {
  afterEach(() => jest.useRealTimers());

  it("shows the plan, what the status means, the history with its reason, and the payments to Finance", async () => {
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["FA"], "suspended"),
    );
    expect(await screen.findByTestId("subscription-status-note")).toHaveTextContent(
      /read-only access until the plan is resumed/,
    );
    const history = within(await screen.findByTestId("subscription-history"));
    expect(await history.findByText("Paused")).toBeOnTheScreen();
    expect(
      history.getByText(/^10 January.*, by Farah Finance\. Cheque bounced$/),
    ).toBeOnTheScreen();
    expect(await screen.findByTestId("account-payments")).toBeOnTheScreen();
    // Finance resumes a paused plan; it may not cancel or extend.
    expect(await screen.findByTestId("subscription-resume")).toBeOnTheScreen();
    expect(screen.queryByTestId("subscription-cancel")).toBeNull();
    expect(screen.queryByTestId("subscription-extend")).toBeNull();
  });

  it("pauses an active plan with a reason, refusing an empty one first", async () => {
    const sent: Sent = {};
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["FA"], "active", sent),
    );
    await fireEvent.press(await screen.findByTestId("subscription-suspend"));
    await fireEvent.press(screen.getByTestId("subscription-change-submit"));
    expect(await screen.findByText("Give a reason of at least 3 characters.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("subscription-change-reason"), "Cheque bounced");
    await fireEvent.press(screen.getByTestId("subscription-change-submit"));
    await waitFor(() => expect(sent.path).toBe("suspend"));
    expect(sent.body).toEqual({ reason: "Cheque bounced" });
  });

  it("lets the Super Admin add days", async () => {
    const sent: Sent = {};
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["SA"], "active", sent),
    );
    await fireEvent.press(await screen.findByTestId("subscription-extend"));
    await fireEvent.changeText(screen.getByTestId("subscription-change-days"), "14");
    await fireEvent.changeText(screen.getByTestId("subscription-change-reason"), "Goodwill");
    await fireEvent.press(screen.getByTestId("subscription-change-submit"));
    await waitFor(() => expect(sent.path).toBe("extend"));
    expect(sent.body).toEqual({ days: 14, reason: "Goodwill" });
  });

  it("says how long is left, the days it runs and how it was paid", async () => {
    setToday("2027-05-03T06:30:00.000Z");
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["FA"], "active"),
    );
    const dates = within(await screen.findByTestId("subscription-facts"));
    expect(screen.getByText("28 days left")).toBeOnTheScreen();
    expect(dates.getByText(/^\d+ of 151 days used$/)).toBeOnTheScreen();
    expect(await dates.findByLabelText(/^Plan: \d+ days, ₹25,000$/)).toBeOnTheScreen();
    expect(dates.getByLabelText("Starts: 1 January 2027")).toBeOnTheScreen();
    expect(dates.getByLabelText("Ends: 1 June 2027")).toBeOnTheScreen();
    expect(dates.getByLabelText("Paid: Recorded by the team")).toBeOnTheScreen();
  });

  it("lets Finance pause the client's whole account, by the name they may read", async () => {
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["FA"], "active"),
    );
    expect(await screen.findByText("Riya & Arjun’s plan")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("account-pause"));
    expect(await screen.findByText("Pause Riya & Arjun’s account")).toBeOnTheScreen();
  });

  it("shows Sales the plan without the Finance ledger, with Cancel but no Pause", async () => {
    await renderWithApi(
      <SubscriptionDetailScreen subscriptionId={SUBSCRIPTION_ID} />,
      detailFetch(["SM"], "active"),
    );
    expect(await screen.findByTestId("subscription-cancel")).toBeOnTheScreen();
    expect(screen.queryByTestId("subscription-suspend")).toBeNull();
    expect(screen.queryByTestId("account-payments")).toBeNull();
    expect(screen.queryByTestId("account-access")).toBeNull();
  });
});
