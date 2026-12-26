import { useState } from "react";

import { useIsOnline, useSayPaid } from "@ampm/api-client";
import { isAppError, type FamilyMilestone } from "@ampm/core";
import { Button, ConfirmSheet, useToast } from "@ampm/ui";

import { leftToPay, priceText } from "./family-payment.format";

export interface SayPaidProps {
  readonly milestone: FamilyMilestone;
  /** What they were asked to write on the transfer. */
  readonly reference: string;
}

/**
 * "I’ve paid" on a payment that waits (Portal-Budget, D-326). It asks once, then tells AMPM's Finance team where to
 * look; it moves no money and settles nothing. Gone once they have said it; it needs a signal (D-417).
 *
 *   <SayPaid milestone={milestone} reference={reference} />
 */
export function SayPaid({ milestone, reference }: SayPaidProps) {
  const said = useSayPaid(milestone.id);
  const toast = useToast();
  const isOnline = useIsOnline();
  const [isAsking, setAsking] = useState(false);
  if (milestone.status !== "invoiced" || milestone.saidPaidAt) return null;
  const left = leftToPay(milestone);
  const tell = (): void =>
    said.mutate(undefined, {
      onSuccess: () => {
        setAsking(false);
        toast.show({ title: "AMPM knows, and is looking for it", tone: "success" });
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "AMPM didn’t hear that. Try again.",
          tone: "danger",
        }),
    });
  return (
    <>
      <Button
        variant="secondary"
        disabled={!isOnline}
        onPress={() => setAsking(true)}
        testID="payment-say-paid"
      >
        {isOnline ? "I’ve paid" : "Saying it’s paid needs a signal"}
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title="Have you paid it?"
        description={`AMPM looks for ${left ? priceText(left) : "it"} in its bank account, with ${reference} as the reference, and tells you once it has come.`}
        confirmLabel="Yes, I’ve paid"
        cancelLabel="Not yet"
        loading={said.isPending}
        onConfirm={tell}
        testID="payment-say-paid-sheet"
      />
    </>
  );
}
