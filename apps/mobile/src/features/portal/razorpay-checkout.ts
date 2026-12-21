import { Platform } from "react-native";
import type * as RazorpayModule from "react-native-razorpay";

import { checkoutRequest, readCheckoutResult } from "./razorpay-checkout.payload";
import {
  RazorpayCheckoutDismissedError,
  RazorpayCheckoutFailedError,
  type RazorpayCheckoutOptions,
  type RazorpayCheckoutResult,
} from "./razorpay-checkout.types";

export { RazorpayCheckoutDismissedError } from "./razorpay-checkout.types";

/**
 * Razorpay's kit is part of AMPM's own build only, and importing it at start would stop the app from
 * opening in Expo Go, so it is loaded when a client pays.
 */
function phoneKit(): (typeof RazorpayModule)["default"] {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded on use, see above
  const kit: typeof RazorpayModule = require("react-native-razorpay");
  return kit.default;
}

/**
 * "The client closed it without paying". Razorpay's two phone kits number their results the opposite
 * way round: 2 is cancelled on iOS and no network on Android, 0 is no network on iOS and cancelled on
 * Android.
 */
const cancelledCode = (): number => (Platform.OS === "android" ? 0 : 2);

/** The kit rejects with `{ code, description }`; the description is the bank's text, never shown. */
function checkoutError(error: unknown): Error {
  const failure = error as { code?: unknown; description?: unknown } | null;
  if (failure?.code === cancelledCode()) return new RazorpayCheckoutDismissedError();
  const { description } = failure ?? {};
  return new RazorpayCheckoutFailedError(
    typeof description === "string" ? description : "Payment failed",
  );
}

/**
 * The phone apps: open Razorpay's own checkout screen for an order (card, UPI, net banking) and resolve
 * with the success result, to verify server-side (D-257). Rejects with RazorpayCheckoutDismissedError
 * when the client closes it, or RazorpayCheckoutFailedError when the payment fails. The browser's
 * version is razorpay-checkout.web.ts.
 */
export async function openRazorpayCheckout(
  options: RazorpayCheckoutOptions,
): Promise<RazorpayCheckoutResult> {
  let response: unknown;
  try {
    response = await phoneKit().open(checkoutRequest(options));
  } catch (error) {
    throw checkoutError(error);
  }
  return readCheckoutResult(response);
}
