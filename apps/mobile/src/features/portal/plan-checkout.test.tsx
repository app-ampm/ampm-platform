import RazorpayCheckout from "react-native-razorpay";

import type * as RouterStub from "./portal.test-router";

import { setAccessToken } from "@/lib/session";

import { act, fireEvent, screen, waitFor } from "../../test/render";
import {
  ME_LOCKED,
  ME_SUBSCRIBER,
  PLAN,
  SUBSCRIPTION_ID,
  failure,
  jsonResponse,
  portalApi,
  renderPortal,
  type Handler,
} from "./portal.fixtures";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("./portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

const open = jest.mocked(RazorpayCheckout.open);

const PAY = { name: "Pay ₹50,000" } as const;
const RESUME = { name: "Resume payment" } as const;
const CANCELLED = { code: 2, description: "Payment cancelled by user" }; // the tests run as iOS
const SIGNED = {
  razorpay_payment_id: "pay_1",
  razorpay_order_id: "order_1",
  razorpay_signature: "signature_1",
};

/** `POST /crm/portal/subscriptions` answering with a real Razorpay order. */
const subscribed: Handler = () =>
  jsonResponse(
    {
      data: {
        subscriptionId: SUBSCRIPTION_ID,
        status: "pending_payment",
        order: {
          provider: "razorpay",
          orderId: "order_1",
          amount: PLAN.price,
          keyId: "key_public",
        },
      },
    },
    201,
  );

/** `POST /crm/portal/bank-transfer`: the plan waits for the transfer, with no order to pay online. */
const awaitingTransfer: Handler = () =>
  jsonResponse({ data: { subscriptionId: SUBSCRIPTION_ID, status: "pending_payment" } }, 201);

/** The portal of a client whose plan the server opens when `opens()` runs. */
async function renderCheckout(verify: (opens: () => void) => Handler) {
  let me = ME_LOCKED;
  const opens = () => {
    me = ME_SUBSCRIBER;
  };
  const startOnline = jest.fn(subscribed);
  await renderPortal(
    portalApi(ME_LOCKED, {
      "GET /me": () => jsonResponse({ data: me }),
      "POST /crm/portal/subscriptions": startOnline,
      "POST /crm/portal/bank-transfer": awaitingTransfer,
      "POST /crm/portal/verify-payment": verify(opens),
    }),
  );
  return { opens, startOnline };
}

const verified =
  (opens: () => void): Handler =>
  () => {
    opens();
    return jsonResponse({ data: { subscriptionId: SUBSCRIPTION_ID, status: "active" } });
  };

beforeEach(() => {
  open.mockReset();
  setAccessToken("signed-in-token"); // the chat is a signed-in client's
});
afterEach(() => setAccessToken(null));

describe("Paying for a plan with Razorpay in the phone app (CP-11, D-257)", () => {
  it("opens Razorpay on Pay, confirms the payment and opens the subscriber home", async () => {
    open.mockResolvedValueOnce(SIGNED);
    await renderCheckout(verified);
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByTestId("venue-search")).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("keeps the payment waiting when the client closes Razorpay, and lets them resume it", async () => {
    open.mockRejectedValueOnce(CANCELLED).mockResolvedValueOnce(SIGNED);
    await renderCheckout(verified);
    await fireEvent.press(await screen.findByRole("button", PAY));
    const resume = await screen.findByRole("button", RESUME);
    expect(screen.queryByText("The payment did not go through")).toBeNull();
    await fireEvent.press(resume);
    expect(await screen.findByTestId("venue-search")).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it("starts the plan for a bank transfer without opening Razorpay, and can still pay online", async () => {
    open.mockResolvedValueOnce(SIGNED);
    const { startOnline } = await renderCheckout(verified);
    await fireEvent.press(await screen.findByRole("radio", { name: /^Bank transfer/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Pay by bank transfer" }));
    await fireEvent.press(await screen.findByRole("link", { name: "Ask for the bank details" }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/portal/chat/new", params: {} });
    expect(open).not.toHaveBeenCalled();
    // No online payment has been started, so Finance sees the transfer and not an unfinished one (D-305).
    expect(startOnline).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Pay online instead" }));
    expect(await screen.findByTestId("venue-search")).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("says so when the payment fails, and keeps it resumable", async () => {
    open.mockRejectedValueOnce({ code: 1, description: "Card declined by bank" });
    await renderCheckout(verified);
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByText("The payment did not go through")).toBeOnTheScreen();
    expect(screen.queryByText("Card declined by bank")).toBeNull();
    expect(screen.getByRole("button", RESUME)).toBeOnTheScreen();
  });

  it("waits for the bank when the money isn't taken yet, and opens the plan by itself once it is", async () => {
    jest.useFakeTimers();
    open.mockResolvedValueOnce(SIGNED);
    const held: Handler = () =>
      jsonResponse({ data: { subscriptionId: SUBSCRIPTION_ID, status: "pending_payment" } });
    const { opens } = await renderCheckout(() => held);
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByText("Your payment is on its way")).toBeOnTheScreen();
    expect(screen.queryByRole("button", RESUME)).toBeNull();
    opens(); // Razorpay's webhook, a little later
    await act(() => jest.advanceTimersByTimeAsync(10_000));
    expect(await screen.findByTestId("venue-search")).toBeOnTheScreen();
    jest.useRealTimers();
  });

  it("opens the plan when the payment is approved after Razorpay was closed", async () => {
    const { opens } = await renderCheckout(verified);
    open.mockImplementationOnce(() => {
      opens(); // Razorpay's webhook reached the server first
      return Promise.reject(CANCELLED);
    });
    await fireEvent.press(await screen.findByRole("button", PAY));
    expect(await screen.findByTestId("venue-search")).toBeOnTheScreen();
  });

  it("opens the plan when only the reply to the confirmation is lost", async () => {
    open.mockResolvedValueOnce(SIGNED);
    await renderCheckout((opens) => () => {
      opens();
      return failure("internal", 500);
    });
    await fireEvent.press(await screen.findByRole("button", PAY));
    await waitFor(() => expect(screen.getByTestId("venue-search")).toBeOnTheScreen());
  });
});
