import { Button, Callout, Stack, Text, cn } from "@ampm/ui";

import type { PlanPurchase } from "./use-plan-purchase";

export interface PlanActionProps {
  readonly purchase: PlanPurchase;
  /** What the gold button says: "Pay ₹50,000", "Renew for ₹50,000". */
  readonly label: string;
  /** primary: the screen's one gold action (a lone plan); secondary when several plans compete. */
  readonly variant?: "primary" | "secondary" | undefined;
  readonly noteClassName?: string | undefined;
}

/**
 * A started subscription waits for its payment: the dev stub completes it directly (a demo control), while
 * a real Razorpay order reopens the hosted checkout to resume the payment. It stays busy and disabled
 * while the payment is on its way, so it can't be sent twice.
 */
function PendingPayment({ purchase }: { readonly purchase: PlanPurchase }) {
  const isActivating = purchase.phase === "activating";
  return (
    <Stack gap={3}>
      <Callout
        kind="awaiting-confirmation"
        title="Finish the payment and the hotels open straight away."
      />
      <Button
        fullWidth
        size="lg"
        loading={isActivating}
        disabled={isActivating}
        onPress={purchase.completePayment}
      >
        {purchase.demo ? "Complete payment (demo)" : "Resume payment"}
      </Button>
    </Stack>
  );
}

/** Pay for the plan, with the terms under the button; once it is started, finish the payment. */
export function PlanAction({
  purchase,
  label,
  variant = "primary",
  noteClassName,
}: PlanActionProps) {
  if (purchase.phase !== "idle") return <PendingPayment purchase={purchase} />;
  return (
    <Stack gap={3.5}>
      <Button
        fullWidth
        size="lg"
        variant={variant}
        loading={purchase.subscribing}
        onPress={purchase.subscribe}
        className="min-h-14.5"
      >
        {label}
      </Button>
      <Text
        variant="bodySmall"
        tone="muted"
        align="center"
        className={cn("md:text-left", noteClassName)}
      >
        Secure payment by Razorpay. It can’t be refunded, and it won’t renew by itself.
      </Text>
    </Stack>
  );
}
