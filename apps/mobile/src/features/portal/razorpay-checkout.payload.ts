import {
  RazorpayCheckoutFailedError,
  type RazorpayCheckoutOptions,
  type RazorpayCheckoutResult,
} from "./razorpay-checkout.types";

/** What Razorpay's checkout is opened with, the same in the browser and in the phone apps. */
export function checkoutRequest(options: RazorpayCheckoutOptions) {
  return {
    key: options.keyId,
    order_id: options.orderId,
    amount: options.amount.minor,
    currency: options.amount.currency,
    name: "AMPM",
    description: options.description,
  };
}

/** Read Razorpay's success payload, failing closed if any of the three fields is missing. */
export function readCheckoutResult(response: unknown): RazorpayCheckoutResult {
  const r = response as {
    razorpay_payment_id?: string;
    razorpay_order_id?: string;
    razorpay_signature?: string;
  } | null;
  if (!r?.razorpay_payment_id || !r.razorpay_order_id || !r.razorpay_signature) {
    throw new RazorpayCheckoutFailedError("Razorpay returned an incomplete result");
  }
  return {
    razorpayPaymentId: r.razorpay_payment_id,
    razorpayOrderId: r.razorpay_order_id,
    razorpaySignature: r.razorpay_signature,
  };
}
