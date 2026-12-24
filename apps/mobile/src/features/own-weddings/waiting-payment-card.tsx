import { clientAmount, type FamilyMilestone } from "@ampm/core";
import { Button, Card, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { familyPaymentChip, leftToPay, saidPaidWords } from "./family-payment.format";
import { GetInvoice } from "./get-invoice";
import { paymentHref } from "./own-wedding.format";
import { SayPaid } from "./say-paid";

export interface WaitingPaymentCardProps {
  readonly milestone: FamilyMilestone;
  /** What to write on the bank transfer. */
  readonly reference: string;
}

function HowToPay({ milestone, reference }: WaitingPaymentCardProps) {
  if (milestone.saidPaidAt) return <Text>{saidPaidWords(milestone.saidPaidAt)}</Text>;
  return (
    <Text>
      Pay by bank transfer and write{" "}
      <Text weight="bold" className="web:whitespace-nowrap">
        {reference}
      </Text>{" "}
      as the reference.
    </Text>
  );
}

/**
 * The payment that waits for the family, beside what the wedding comes to (App-Budget, Portal-Budget): gold at a
 * desk while it needs them, paper on a phone and once they have said it is paid.
 *
 *   <WaitingPaymentCard milestone={milestone} reference={reference} />
 */
export function WaitingPaymentCard({ milestone, reference }: WaitingPaymentCardProps) {
  const { isWide } = useWindowClass();
  const link = usePageLink();
  const { id, position, of, name } = milestone;
  const left = leftToPay(milestone);
  return (
    <Card
      tone={isWide && !milestone.saidPaidAt ? "gold" : "paper"}
      className="gap-2.5 rounded-xl p-4.5 md:w-96 md:rounded-3xl md:px-7.5 md:py-6.5"
      testID="budget-waiting-payment"
    >
      <Row gap={2} justify="between" align="center" wrap>
        <Text weight="bold" tone="muted">{`Payment ${position} of ${of}`}</Text>
        <StatusChip {...familyPaymentChip(milestone, new Date())} testID="waiting-payment-status" />
      </Row>
      <Stack gap={1}>
        {left ? <MoneyText amount={clientAmount(left.minor)} variant="display" /> : null}
        <Text weight="semibold">{name}</Text>
      </Stack>
      <HowToPay milestone={milestone} reference={reference} />
      <Row gap={2.5} wrap className="mt-1.5">
        <GetInvoice milestone={milestone} />
        <SayPaid milestone={milestone} reference={reference} />
      </Row>
      <Button
        variant="ghost"
        size="sm"
        iconEnd="chevron-right"
        {...link(paymentHref(id))}
        className="-mb-2 -ml-2"
        testID="budget-open-payment"
      >
        {milestone.saidPaidAt ? "See this payment" : "How to pay it"}
      </Button>
    </Card>
  );
}
