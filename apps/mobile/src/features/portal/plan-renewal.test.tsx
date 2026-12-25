import type { PortalPlan } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { PlanScreen } from "./plan-screen";
import {
  ENDED_PLAN,
  ME_ENDED,
  ME_LOCKED,
  ME_SUBSCRIBER,
  NO_PLAN,
  RENEWAL,
  TERM,
  WEDDING,
  failure,
  jsonResponse,
  portalApi,
  renderPortal,
} from "./portal.fixtures";
import type * as RouterStub from "./portal.test-router";

const mockPush = jest.fn();
const mockDismissTo = jest.fn();
// The shared Link renders Expo Router's: the stub presses it through to `push` (portal.test-router).
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    dismissTo: (href) => mockDismissTo(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

beforeEach(() => mockPush.mockClear());

const ENDING: PortalPlan = {
  current: { ...TERM, status: "expiring" },
  next: null,
  renewable: true,
};
const RECEIPT = {
  id: "0190f3a0-0000-7000-8000-0000000000d1",
  amount: { minor: 5_000_000, currency: "INR" },
  purpose: "subscription",
  method: "gateway",
  status: "succeeded",
  paidAt: "2026-01-10T12:00:00.000Z",
  createdAt: "2026-01-10T12:00:00.000Z",
};

const withPlan = (me: typeof ME_LOCKED, plan: PortalPlan, receipts: unknown[] = []) =>
  portalApi(me, {
    "GET /crm/portal/plan": () => jsonResponse({ data: plan }),
    "GET /crm/portal/payments": () => jsonResponse({ data: { items: receipts } }),
  });

describe("The client's plan and renewal (CP-01, CP-11, D-217)", () => {
  it("shows the plan's end on the home, with the banner's Renew leading to the plan page", async () => {
    await renderPortal(withPlan(ME_SUBSCRIBER, ENDING));
    expect(await screen.findByText("Your plan ends on 10 Jan 2027")).toBeOnTheScreen();
    expect(screen.getByTestId("manage-plan-link")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Renew your plan" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/plan");
    await fireEvent.press(screen.getByTestId("manage-plan-link"));
    expect(mockPush).toHaveBeenLastCalledWith("/portal/plan");
  });

  it("offers the plans to renew with on the plan page, beside the receipts", async () => {
    await renderWithApi(<PlanScreen />, withPlan(ME_SUBSCRIBER, ENDING, [RECEIPT]));
    expect(await screen.findByTestId("plan-renew")).toBeOnTheScreen();
    expect(await screen.findByText("Pay ₹50,000")).toBeOnTheScreen();
    expect(await screen.findByText("Plan, paid online, 10 Jan 2026")).toBeOnTheScreen();
    // The banner on the plan page has no Renew of its own: the plans are right there.
    expect(screen.queryByRole("link", { name: "Renew your plan" })).toBeNull();
  });

  it("shows a client without a plan the way to one, over the empty receipts", async () => {
    await renderWithApi(<PlanScreen />, withPlan(ME_LOCKED, NO_PLAN));
    expect(await screen.findByText("You don’t have a plan yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "See plans" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/portal");
  });

  it("shows a paid renewal as the next term and offers no second Renew", async () => {
    const renewed: PortalPlan = { current: ENDING.current, next: RENEWAL, renewable: false };
    await renderWithApi(<PlanScreen />, withPlan(ME_SUBSCRIBER, renewed));
    expect(await screen.findByText("Next term")).toBeOnTheScreen();
    expect(screen.getByText("Your plan is renewed")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-renew")).toBeNull();
    expect(
      await screen.findByText("No payments yet. Your receipts show here once you pay."),
    ).toBeOnTheScreen();
  });

  it("asks a client whose plan ended to renew, with their receipts", async () => {
    const ended: PortalPlan = {
      current: { ...TERM, status: "expired" },
      next: null,
      renewable: true,
    };
    await renderPortal(withPlan(ME_LOCKED, ended, [RECEIPT]));
    expect(await screen.findByText("Your plan ended. Everything is still here.")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Renew for ₹50,000" })).toBeOnTheScreen();
    expect(screen.getByText("Another month, from the day you pay.")).toBeOnTheScreen();
    expect(screen.queryByTestId("activation-steps")).toBeNull();
    expect(await screen.findByTestId(`receipt-${RECEIPT.id}`)).toBeOnTheScreen();
  });

  it("sells nothing over a plan AMPM has paused", async () => {
    const paused: PortalPlan = {
      current: { ...TERM, status: "suspended" },
      next: null,
      renewable: false,
    };
    await renderPortal(withPlan(ME_LOCKED, paused));
    expect(await screen.findByText("Your plan is paused")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^(Pay|Renew) / })).toBeNull();
  });
});

/** An account from before the "Your wedding" step: it had a plan, and never confirmed the details. */
describe("Renewing with a wedding not confirmed yet (Q2, D-218)", () => {
  /** The portal of such a client; a saved wedding is confirmed, as the API answers. */
  function unconfirmed(me: typeof ME_LOCKED, plan: PortalPlan): typeof fetch {
    let wedding = { ...WEDDING, confirmedAt: null as string | null };
    return portalApi(me, {
      "GET /crm/portal/plan": () => jsonResponse({ data: plan }),
      "GET /crm/portal/wedding": () => jsonResponse({ data: wedding }),
      "PUT /crm/portal/wedding": () => {
        wedding = WEDDING;
        return jsonResponse({ data: wedding });
      },
    });
  }

  it.each([
    ["the page of an ended plan", "Renew for ₹50,000", (api: typeof fetch) => renderPortal(api)],
    ["the plan page", "Pay ₹50,000", (api: typeof fetch) => renderWithApi(<PlanScreen />, api)],
  ])("asks for it before the payment on %s", async (_page, pay, open) => {
    await open(unconfirmed(ME_ENDED, ENDED_PLAN));
    expect(await screen.findByTestId("wedding-form")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: pay })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pay by bank transfer" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Continue to payment" }));

    expect(await screen.findByRole("button", { name: pay })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pay by bank transfer" })).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-form")).toBeNull();
  });

  it.each(["Renew for ₹50,000", "Pay by bank transfer"])(
    "says why when the server refuses %s",
    async (way) => {
      const reason = "Tell us about your wedding before choosing a plan";
      const refuse = () => failure("conflict", 409, reason);
      await renderPortal(
        portalApi(ME_ENDED, {
          "GET /crm/portal/plan": () => jsonResponse({ data: ENDED_PLAN }),
          "POST /crm/portal/subscriptions": refuse,
          "POST /crm/portal/bank-transfer": refuse,
        }),
      );
      await fireEvent.press(await screen.findByRole("button", { name: way }));
      expect(await screen.findByText("Could not start the subscription")).toBeOnTheScreen();
      expect(screen.getByText(reason)).toBeOnTheScreen();
    },
  );
});
