import { rebuiltOnChange } from "../../../common/provider-keys/rebuilt-on-change.js";
import type { Env } from "../../../env.js";
import {
  RazorpayPaymentAdapter,
  StubPaymentAdapter,
  type CreateOrderInput,
  type PaymentAdapter,
  type PaymentLogger,
} from "./payment.adapter.js";
import type { SettlementDay } from "./settlement-report.js";

const SETTINGS = [
  "PAYMENT_PROVIDER",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
] as const satisfies readonly (keyof Env)[];

/** Razorpay as the settings have it, or the stand-in while they have none. */
function adapterFor(env: Env, logger: PaymentLogger): PaymentAdapter {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: hook } = env;
  return env.PAYMENT_PROVIDER === "razorpay" && id && secret && hook
    ? new RazorpayPaymentAdapter(id, secret, hook, logger)
    : new StubPaymentAdapter();
}

/**
 * The payment gateway of this moment: each call goes to the one the settings name now, so keys a Super Admin pastes on the
 * Developer page (D-436) hold from the next payment on, without a restart.
 *
 * @example
 * const gateway: PaymentAdapter = new CurrentPaymentAdapter(env, logger, () => keys.changedAt("payments"));
 */
export class CurrentPaymentAdapter implements PaymentAdapter {
  private readonly now: () => PaymentAdapter;

  constructor(
    env: Env,
    logger: PaymentLogger,
    private readonly changedAt: () => Date | null,
  ) {
    this.now = rebuiltOnChange(env, SETTINGS, () => adapterFor(env, logger));
  }

  get provider() {
    return this.now().provider;
  }

  get keyId() {
    return this.now().keyId;
  }

  get keysSince() {
    return this.changedAt();
  }

  createOrder(input: CreateOrderInput) {
    return this.now().createOrder(input);
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined) {
    return this.now().verifyWebhookSignature(rawBody, signature);
  }

  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string | undefined) {
    return this.now().verifyCheckoutSignature(orderId, paymentId, signature);
  }

  isCaptured(orderId: string, paymentId: string) {
    return this.now().isCaptured(orderId, paymentId);
  }

  parseEvent(rawBody: Buffer) {
    return this.now().parseEvent(rawBody);
  }

  settlementLines(day: SettlementDay) {
    return this.now().settlementLines(day);
  }
}
