import { useEffect, useState } from "react";

import {
  useCompletePayment,
  usePortalBankTransfer,
  usePortalSubscribe,
  useRefreshPortalPlan,
  useVerifyPayment,
} from "@ampm/api-client";
import { type SubscriptionOrder } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { messageOf } from "@/features/auth/refusal-text";

import { paymentPhase, type PaymentPhase } from "./portal.format";
import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "./razorpay-checkout";

interface Pending {
  readonly subscriptionId: string;
  /** The order to pay online; none while the plan waits for a bank transfer. */
  readonly order: SubscriptionOrder | null;
}

export interface PlanPurchase {
  readonly phase: PaymentPhase;
  /** The way of paying is being set up: the plan and its order, or its bank transfer. */
  readonly subscribing: boolean;
  /** The pending payment is the dev stub, so the pay control reads as a demo (not a resumable checkout). */
  readonly demo: boolean;
  readonly subscribe: () => void;
  /** Starts the plan for a bank transfer: Finance then sees it waits for one, and no checkout opens. */
  readonly payByTransfer: () => void;
  /** The client chose a bank transfer; paying online instead (`subscribe`) turns it off. */
  readonly byTransfer: boolean;
  /** The client has paid, and their bank still holds the money: the plan opens by itself once it arrives. */
  readonly withBank: boolean;
  readonly completePayment: () => void;
}

/** How often the plan is read again while a bank holds the money: Razorpay tells the server, not this screen. */
const LOOK_AGAIN_MS = 10_000;

function useLookAgain(isWaiting: boolean, refresh: () => void): void {
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = setInterval(refresh, LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [isWaiting, refresh]);
}

/** A stub order (dev/staging) completes through the dev endpoint; a razorpay order through hosted checkout. */
const isStubOrder = (order: SubscriptionOrder): boolean => order.provider === "stub";

interface CheckoutTools {
  readonly verify: ReturnType<typeof useVerifyPayment>;
  readonly refresh: ReturnType<typeof useRefreshPortalPlan>;
  readonly toast: ReturnType<typeof useToast>;
}

/**
 * Take a pending subscription's payment through Razorpay's checkout (its page in the browser, its own
 * screen in the phone apps) and verify the signed result. A stub order returns early (the caller shows
 * the demo control); a closed checkout stays pending; a failure toasts. Whenever checkout ends without a
 * result, the plan is read again: a UPI payment can be approved after the client has closed it, and then
 * Razorpay's webhook has opened the plan.
 */
function takeHostedPayment(
  { subscriptionId, order }: Pending,
  planName: string,
  tools: CheckoutTools,
): void {
  const { verify, refresh, toast } = tools;
  if (!order || isStubOrder(order)) return; // the stub completes through the dev endpoint, not checkout
  openRazorpayCheckout({
    keyId: order.keyId,
    orderId: order.orderId,
    amount: order.amount,
    description: planName,
  })
    .then((result) =>
      verify.mutate(
        { subscriptionId, ...result },
        {
          onError: () => toast.show({ title: "We could not confirm your payment", tone: "danger" }),
        },
      ),
    )
    .catch((error: unknown) => {
      refresh();
      if (error instanceof RazorpayCheckoutDismissedError) return; // closed it; stay pending
      toast.show({ title: "The payment did not go through", tone: "danger" });
    });
}

/** Starts the plan as a pending subscription, to be paid online or by a bank transfer. */
function useStartPlan(planId: string, onStarted: (target: Pending) => void) {
  const toast = useToast();
  const online = usePortalSubscribe();
  const transfer = usePortalBankTransfer();
  const onError = (error: unknown) =>
    toast.show({
      title: "Could not start the subscription",
      description: messageOf(error),
      tone: "danger",
    });
  return {
    startOnline: () =>
      online.mutate(
        { planId },
        { onSuccess: ({ subscriptionId, order }) => onStarted({ subscriptionId, order }), onError },
      ),
    startTransfer: () =>
      transfer.mutate(
        { planId },
        { onSuccess: ({ subscriptionId }) => onStarted({ subscriptionId, order: null }), onError },
      ),
    starting: online.isPending || transfer.isPending,
  };
}

/**
 * The client's purchase of one plan (CP-11): start a pending subscription, then take its payment. A real
 * Razorpay order opens checkout and posts the signed result to verify-payment; the dev stub
 * completes through the development endpoint. Both mutations refetch `/me`, whose new entitlements open
 * hotel discovery; failures surface as toasts.
 */
export function usePlanPurchase(planId: string, planName: string): PlanPurchase {
  const toast = useToast();
  const complete = useCompletePayment();
  const verify = useVerifyPayment();
  const checkout: CheckoutTools = { verify, refresh: useRefreshPortalPlan(), toast };
  const [pending, setPending] = useState<Pending | null>(null);
  const withBank = verify.data?.status === "pending_payment";
  useLookAgain(withBank, checkout.refresh);
  const { startOnline, startTransfer, starting } = useStartPlan(planId, (target) => {
    setPending(target);
    takeHostedPayment(target, planName, checkout);
  });

  const completePayment = (): void => {
    if (!pending?.order) return;
    if (!isStubOrder(pending.order)) {
      takeHostedPayment(pending, planName, checkout); // reopen a closed checkout
      return;
    }
    complete.mutate(
      { subscriptionId: pending.subscriptionId },
      { onError: () => toast.show({ title: "Could not complete the payment", tone: "danger" }) },
    );
  };

  // Activating stays true from the payment's first tap through the /me refetch, so it can't be re-sent.
  const settling = complete.isPending || complete.isSuccess || verify.isPending || verify.isSuccess;
  return {
    phase: paymentPhase(pending?.subscriptionId ?? null, settling),
    subscribing: starting,
    demo: pending?.order ? isStubOrder(pending.order) : false,
    subscribe: startOnline,
    payByTransfer: startTransfer,
    byTransfer: pending !== null && pending.order === null,
    withBank,
    completePayment,
  };
}
