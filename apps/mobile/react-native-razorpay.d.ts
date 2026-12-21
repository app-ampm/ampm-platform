/** Razorpay's phone kit ships no types; this is the one call AMPM makes (razorpay-checkout.ts). */
declare module "react-native-razorpay" {
  const RazorpayCheckout: {
    /** Resolves with Razorpay's signed result; rejects with `{ code, description }`. */
    readonly open: (options: Readonly<Record<string, unknown>>) => Promise<unknown>;
  };
  // eslint-disable-next-line import-x/no-default-export -- how the package exports it
  export default RazorpayCheckout;
}
