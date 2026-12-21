import { Platform } from "react-native";
import RazorpayCheckout from "react-native-razorpay";

import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "./razorpay-checkout";
import { RazorpayCheckoutFailedError } from "./razorpay-checkout.types";

const open = jest.mocked(RazorpayCheckout.open);

const OPTIONS = {
  keyId: "key_public",
  orderId: "order_1",
  amount: { minor: 5_000_000, currency: "INR" as const },
  description: "Hotel Discovery",
};
const SIGNED = {
  razorpay_payment_id: "pay_1",
  razorpay_order_id: "order_1",
  razorpay_signature: "signature_1",
};

afterEach(() => jest.restoreAllMocks());

describe("openRazorpayCheckout in the phone apps (D-257)", () => {
  it("opens the order with the public key and the amount in paise, and reads the signed result", async () => {
    open.mockResolvedValueOnce(SIGNED);
    await expect(openRazorpayCheckout(OPTIONS)).resolves.toEqual({
      razorpayPaymentId: "pay_1",
      razorpayOrderId: "order_1",
      razorpaySignature: "signature_1",
    });
    expect(open).toHaveBeenLastCalledWith({
      key: "key_public",
      order_id: "order_1",
      amount: 5_000_000,
      currency: "INR",
      name: "AMPM",
      description: "Hotel Discovery",
    });
  });

  // The two kits number their results the opposite way round.
  it.each([
    ["ios", 2, RazorpayCheckoutDismissedError],
    ["ios", 0, RazorpayCheckoutFailedError],
    ["android", 0, RazorpayCheckoutDismissedError],
    ["android", 2, RazorpayCheckoutFailedError],
  ] as const)("on %s, reads code %i as %p", async (os, code, expected) => {
    jest.replaceProperty(Platform, "OS", os);
    open.mockRejectedValueOnce({ code, description: "From the bank" });
    await expect(openRazorpayCheckout(OPTIONS)).rejects.toBeInstanceOf(expected);
  });

  it.each([null, {}, { ...SIGNED, razorpay_signature: undefined }])(
    "refuses a result it cannot verify: %p",
    async (response) => {
      open.mockResolvedValueOnce(response);
      await expect(openRazorpayCheckout(OPTIONS)).rejects.toBeInstanceOf(
        RazorpayCheckoutFailedError,
      );
    },
  );

  it("treats an unexplained refusal as a failed payment", async () => {
    open.mockRejectedValueOnce(undefined);
    await expect(openRazorpayCheckout(OPTIONS)).rejects.toThrow("Payment failed");
  });
});
