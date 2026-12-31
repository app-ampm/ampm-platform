import type { FamilyMilestone } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { isToPay, leftToPay, payHeading, priceText, saidPaidWords } from "./family-payment.format";
import { GetInvoice } from "./get-invoice";
import { paymentHref } from "./own-wedding.format";
import { SayPaid } from "./say-paid";

export interface WaitingPaymentCardProps {
  readonly milestone: FamilyMilestone;
  /** What to write on the bank transfer. */
  readonly reference: string;
}

/** Which payment it is, and how it is paid. */
function HowToPay({ milestone, reference }: WaitingPaymentCardProps) {
  const { name, position, of } = milestone;
  return (
    <Text className="text-md">
      {`${name}, payment ${position} of ${of}. The invoice is ready. Pay by bank transfer and write `}
      <Text weight="bold" className="text-md web:whitespace-nowrap">
        {reference}
      </Text>
      {" as the reference."}
    </Text>
  );
}

/** Once they have said it is paid there is nothing to do: AMPM is looking for it. */
function BeingChecked({ milestone }: Pick<WaitingPaymentCardProps, "milestone">) {
  const link = usePageLink();
  const { id, name, saidPaidAt } = milestone;
  const left = leftToPay(milestone);
  return (
    <Panel title="AMPM is checking your payment" testID="budget-waiting-payment">
      <Text weight="semibold" tone="primary" className="text-md">
        {left ? `${priceText(left)}, ${name}` : name}
      </Text>
      {saidPaidAt ? <Text className="text-md">{saidPaidWords(saidPaidAt)}</Text> : null}
      <Row gap={5} wrap className="mt-1.5">
        <Button variant="link" {...link(paymentHref(id))} testID="budget-open-payment">
          See this payment
        </Button>
        <GetInvoice milestone={milestone} />
      </Row>
    </Panel>
  );
}

/**
 * The payment that waits for the family, the budget's one card to act on (ABudget): how much and by when, and the way to
 * its page, which has the account. A quiet panel once they have said it is paid.
 *
 *   <WaitingPaymentCard milestone={milestone} reference={reference} />
 */
export function WaitingPaymentCard({ milestone, reference }: WaitingPaymentCardProps) {
  const link = usePageLink();
  if (!isToPay(milestone)) return <BeingChecked milestone={milestone} />;
  return (
    <Panel title={payHeading(milestone, new Date())} tone="ivory" testID="budget-waiting-payment">
      <HowToPay milestone={milestone} reference={reference} />
      <Button
        size="lg"
        fullWidth
        {...link(paymentHref(milestone.id))}
        className="mt-2"
        testID="budget-open-payment"
      >
        See how to pay
      </Button>
      <Row gap={5} wrap>
        <GetInvoice milestone={milestone} />
        <SayPaid milestone={milestone} reference={reference} look="quiet" />
      </Row>
    </Panel>
  );
}
