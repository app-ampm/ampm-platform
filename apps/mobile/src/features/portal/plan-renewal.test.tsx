import type { PortalPlan } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { PAVILION } from "../hotels/hotels-screen.fixtures";
import { PlanScreen } from "./plan-screen";
import {
  ME_LOCKED,
  ME_SUBSCRIBER,
  NO_PLAN,
  RENEWAL,
  TERM,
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
      screen.getByText("No payments yet. Your receipts show here once you pay."),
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

  it("keeps a wedding's own hotel open once the plan has ended (D-311)", async () => {
    const wedded = {
      ...ME_LOCKED,
      entitlements: {
        ...ME_LOCKED.entitlements,
        modules: ["hotel_discovery" as const],
        hotelReach: ["project_hotels" as const],
      },
    };
    const ended: PortalPlan = {
      current: { ...TERM, status: "expired" },
      next: null,
      renewable: true,
    };
    await renderPortal(
      portalApi(wedded, {
        "GET /crm/portal/plan": () => jsonResponse({ data: ended }),
        "GET /hotels": () => jsonResponse({ data: { items: [PAVILION], nextCursor: null } }),
      }),
    );
    expect(await screen.findByText("Your wedding’s hotel is open to you")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Look at it" }));
    expect(mockPush).toHaveBeenCalledWith("/hotels");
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
