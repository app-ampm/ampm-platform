import type { HotelView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import type * as RouterStub from "./portal.test-router";

import { fireEvent, screen, waitFor } from "../../test/render";
import { HAVELI, PAVILION } from "../hotels/hotels-screen.fixtures";
import {
  ME_LOCKED,
  ME_SUBSCRIBER,
  PLAN,
  SUBSCRIPTION_ID,
  failure,
  jsonResponse,
  pending,
  portalApi,
  renderPortal,
  type Handler,
} from "./portal.fixtures";

const mockPush = jest.fn();
// The shared Link renders Expo Router's: the stub presses it through to `push` (portal.test-router).
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("./portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

beforeEach(() => mockPush.mockClear());

/** `POST /crm/portal/subscriptions` answering with a pending subscription and its gateway order. */
const subscribed: Handler = () =>
  jsonResponse(
    {
      data: {
        subscriptionId: SUBSCRIPTION_ID,
        status: "pending_payment",
        order: { provider: "stub", orderId: "order_1", amount: PLAN.price, keyId: "key_test" },
      },
    },
    201,
  );

const PAY = { name: "Pay ₹50,000" } as const;
const COMPLETE = { name: "Complete payment (demo)" } as const;

/** Someone AMPM runs a wedding for, who reaches its hotels and no others. */
const ON_A_WEDDING = {
  ...ME_LOCKED,
  entitlements: {
    ...ME_LOCKED.entitlements,
    modules: ["hotel_discovery" as const],
    hotelReach: ["project_hotels" as const],
  },
};
const hotels =
  (...items: readonly HotelView[]): Handler =>
  () =>
    jsonResponse({ data: { items, nextCursor: null } });

describe("PortalScreen activation and payment (CP-11)", () => {
  it("shows where they stand, then the plan with its price, what it opens and the terms", async () => {
    await renderPortal(portalApi(ME_LOCKED));
    expect(await screen.findByText("Open every hotel for a month")).toBeOnTheScreen();
    expect(screen.getByTestId("activation-steps")).toBeOnTheScreen();
    // The count comes from its own wedding-details query, which can answer after the title.
    expect(await screen.findByLabelText("Opening your hotels, 1 of 3 done")).toBeOnTheScreen();
    expect(await screen.findByText("₹50,000")).toBeOnTheScreen();
    expect(screen.getByText("One time")).toBeOnTheScreen();
    expect(screen.getByText("We check your dates with the hotel")).toBeOnTheScreen();
    expect(screen.getByText(/^Open from today, /)).toBeOnTheScreen();
    expect(screen.getByText(/can’t be refunded/)).toBeOnTheScreen();
    expect(screen.getByRole("button", PAY)).toBeOnTheScreen();
  });

  it("starts the subscription, completes its payment and opens the subscriber home", async () => {
    let me = ME_LOCKED;
    const completed: Handler = () => {
      me = ME_SUBSCRIBER;
      return jsonResponse({ data: { subscriptionId: SUBSCRIPTION_ID, status: "active" } });
    };
    await renderPortal(
      portalApi(ME_LOCKED, {
        "GET /me": () => jsonResponse({ data: me }),
        "POST /crm/portal/subscriptions": subscribed,
        "POST /crm/portal/complete-payment": completed,
      }),
    );
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByText("Payment pending")).toBeOnTheScreen();
    expect(
      screen.getByText("Finish the payment and the hotels open straight away."),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", PAY)).toBeNull();
    await fireEvent.press(screen.getByRole("button", COMPLETE));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
  });

  it("keeps the payment from being sent twice while it activates", async () => {
    await renderPortal(
      portalApi(ME_LOCKED, {
        "POST /crm/portal/subscriptions": subscribed,
        "POST /crm/portal/complete-payment": pending,
      }),
    );
    await fireEvent.press(await screen.findByRole("button", PAY));
    const complete = await screen.findByRole("button", COMPLETE);
    await fireEvent.press(complete);
    await waitFor(() => expect(complete).toBeDisabled());
  });

  it("says so when the subscription cannot start", async () => {
    await renderPortal(
      portalApi(ME_LOCKED, { "POST /crm/portal/subscriptions": () => failure("internal", 500) }),
    );
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByText("Could not start the subscription")).toBeOnTheScreen();
    expect(screen.getByRole("button", PAY)).toBeOnTheScreen();
  });

  it("says so when the payment cannot complete", async () => {
    await renderPortal(
      portalApi(ME_LOCKED, {
        "POST /crm/portal/subscriptions": subscribed,
        "POST /crm/portal/complete-payment": () => failure("internal", 500),
      }),
    );
    await fireEvent.press(await screen.findByRole("button", PAY));
    await fireEvent.press(await screen.findByRole("button", COMPLETE));
    expect(await screen.findByText("Could not complete the payment")).toBeOnTheScreen();
  });

  it("lets a project member open their wedding's hotels before subscribing (D-311)", async () => {
    // A demo prospect gets the demo home instead: demo-home.test.tsx.
    await renderPortal(portalApi(ON_A_WEDDING, { "GET /hotels": hotels(PAVILION, HAVELI) }));
    expect(await screen.findByText("Your wedding’s hotels are open to you")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: "Look at them" }));
    expect(mockPush).toHaveBeenCalledWith("/hotels");
    expect(screen.getByText("Open every hotel for a month")).toBeOnTheScreen();
  });

  it("says nothing of hotels while the wedding has none", async () => {
    await renderPortal(portalApi(ON_A_WEDDING, { "GET /hotels": hotels() }));
    expect(await screen.findByText("₹50,000")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-hotels-callout")).toBeNull();
  });

  it("offers the hotel requests to a client entitled to hotel assistance", async () => {
    const agreement = {
      ...ME_LOCKED,
      entitlements: { ...ME_LOCKED.entitlements, modules: ["hotel_assistance" as const] },
    };
    await renderPortal(portalApi(agreement));
    await fireEvent.press(await screen.findByRole("link", { name: /Your enquiries/ }));
    expect(mockPush).toHaveBeenCalledWith("/portal/requests");
  });
});

describe("PortalScreen plan catalogue states", () => {
  it("shows the plans' skeleton while they load", async () => {
    await renderPortal(portalApi(ME_LOCKED, { "GET /crm/plans": pending }));
    expect(await screen.findByTestId("portal-plans-loading")).toBeOnTheScreen();
  });

  it("shows the empty state when no plan is on sale", async () => {
    const none: Handler = () => jsonResponse({ data: { items: [] } });
    await renderPortal(portalApi(ME_LOCKED, { "GET /crm/plans": none }));
    expect(await screen.findByText("No plans available yet")).toBeOnTheScreen();
  });

  it("shows the offline state when the plans cannot load", async () => {
    const offline: Handler = () => Promise.reject(new Error("no network"));
    await renderPortal(portalApi(ME_LOCKED, { "GET /crm/plans": offline }));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("shows the error state when the plans fail", async () => {
    await renderPortal(portalApi(ME_LOCKED, { "GET /crm/plans": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("shows every plan on sale with its own pay button", async () => {
    const second = { ...PLAN, id: "018f0000-0000-7000-8000-0000000000a2", planKey: "second" };
    const two: Handler = () => jsonResponse({ data: { items: [PLAN, second] } });
    await renderPortal(portalApi(ME_LOCKED, { "GET /crm/plans": two }));
    expect(await screen.findAllByRole("button", PAY)).toHaveLength(2);
    // Each says which it is; one plan alone needs no name.
    expect(screen.getAllByRole("header", { name: "Hotel Discovery" })).toHaveLength(2);
  });
});
