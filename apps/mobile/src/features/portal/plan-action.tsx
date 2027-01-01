import { useState } from "react";

import { Button, Callout, LinkInText, Stack, Text } from "@ampm/ui";

import { TERMS_URL } from "@/lib/site-links";

import { AskAmpmButton } from "../chat/ask-ampm-button";
import { PayWays, type PayWay } from "./pay-ways";
import type { PlanPurchase } from "./use-plan-purchase";

export interface PlanActionProps {
  readonly purchase: PlanPurchase;
  /** What the button says: "Pay ₹50,000", "Renew for ₹50,000". */
  readonly label: string;
  /** `choice` (default) asks how to pay first; `button` renews at once, with the bank transfer as a link under it. */
  readonly look?: "choice" | "button" | undefined;
}

/**
 * A started subscription waits for its payment: the dev stub completes it directly (a demo control), while
 * a real Razorpay order reopens the hosted checkout to resume the payment. It stays busy and disabled
 * while the payment is on its way, so it can't be sent twice.
 */
function PendingPayment({ purchase }: { readonly purchase: PlanPurchase }) {
  const isActivating = purchase.phase === "activating";
  if (purchase.byTransfer) return <TransferWaiting purchase={purchase} />;
  if (purchase.withBank) return <MoneyOnItsWay />;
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

/** Paid, with the money not seen yet: nothing to do, and nothing to pay twice. */
function MoneyOnItsWay() {
  return (
    <Callout
      kind="awaiting-confirmation"
      title="Your payment is on its way"
      testID="plan-with-bank"
    >
      Don’t pay again. Your plan opens by itself as soon as the money arrives.
    </Callout>
  );
}

/** The plan waits for a bank transfer: how to get the account details, and the way back to paying online. */
function TransferWaiting({ purchase }: { readonly purchase: PlanPurchase }) {
  return (
    <Stack gap={3} testID="plan-by-transfer">
      <Callout kind="awaiting-confirmation" title="We’ll send you the bank details">
        Ask us in the chat. Your hotels open once your transfer reaches us and we have recorded it.
      </Callout>
      <AskAmpmButton about={{}} label="Ask for the bank details" />
      <Button variant="link" disabled={purchase.subscribing} onPress={purchase.subscribe}>
        Pay online instead
      </Button>
    </Stack>
  );
}

/** What paying means, under every button that does. */
function PayTerms() {
  return (
    <Text className="text-sm">
      By paying you accept the{" "}
      <LinkInText href={TERMS_URL} external textVariant="bodySmall">
        terms
      </LinkInText>
      . It can’t be refunded, and it doesn’t renew by itself.
    </Text>
  );
}

type PayProps = Pick<PlanActionProps, "purchase" | "label">;

function PayByChoice({ purchase, label }: PayProps) {
  const [way, setWay] = useState<PayWay>("online");
  const isOnline = way === "online";
  return (
    <Stack gap={4.5}>
      <PayWays value={way} onChange={setWay} />
      <Button
        fullWidth
        size="lg"
        loading={purchase.subscribing}
        onPress={isOnline ? purchase.subscribe : purchase.payByTransfer}
        testID="plan-pay"
      >
        {isOnline ? label : "Pay by bank transfer"}
      </Button>
      <PayTerms />
    </Stack>
  );
}

function PayAtOnce({ purchase, label }: PayProps) {
  return (
    <Stack gap={3.5}>
      <Button
        fullWidth
        size="lg"
        loading={purchase.subscribing}
        onPress={purchase.subscribe}
        testID="plan-pay"
      >
        {label}
      </Button>
      <PayTerms />
      <Button variant="link" disabled={purchase.subscribing} onPress={purchase.payByTransfer}>
        Pay by bank transfer
      </Button>
    </Stack>
  );
}

/** Paying for a plan on its ivory card, with the terms under the one button; once it is started, finishing the payment. */
export function PlanAction({ purchase, label, look = "choice" }: PlanActionProps) {
  if (purchase.phase !== "idle") return <PendingPayment purchase={purchase} />;
  const Pay = look === "choice" ? PayByChoice : PayAtOnce;
  return <Pay purchase={purchase} label={label} />;
}
