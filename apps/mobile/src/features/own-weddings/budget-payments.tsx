import type { FamilyMilestone } from "@ampm/core";
import { Icon, ListItem, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { WaitingWords } from "@/components/waiting-words";
import { usePageLink } from "@/navigation/use-page-link";

import { isToPay, partLeft, paymentDay, priceText, THE_REST } from "./family-payment.format";
import { paymentHref } from "./own-wedding.format";

interface PaymentOf {
  readonly milestone: FamilyMilestone;
}

/** Its day: gold while it waits for them, a gold tick once it is paid, plain for what is still to come. */
function PaymentDay({ milestone }: PaymentOf) {
  const day = paymentDay(milestone, new Date());
  if (isToPay(milestone)) return <WaitingWords>{day}</WaitingWords>;
  const isPaid = milestone.status === "paid";
  return (
    <Row gap={1.5} align="center">
      {isPaid ? <Icon name="check" size="xs" tone="accent" /> : null}
      <Text tone={isPaid ? "primary" : "body"} className="text-sm">
        {day}
      </Text>
    </Row>
  );
}

function PaymentRow({ milestone }: PaymentOf) {
  const link = usePageLink();
  const { id, name, amount } = milestone;
  const price = amount ? priceText(amount) : THE_REST;
  const left = partLeft(milestone);
  const spoken = [name, price, left, paymentDay(milestone, new Date())];
  return (
    <ListItem
      tone="plain"
      title={price}
      subtitle={left ? `${name}, ${left}` : name}
      trailing={<PaymentDay milestone={milestone} />}
      {...link(paymentHref(id))}
      accessibilityLabel={spoken.filter(Boolean).join(", ")}
      testID={`family-payment-${id}`}
    />
  );
}

/**
 * Every payment for the wedding in the order they fall due (ABudget): what is paid, the one that waits, and
 * what is still to come. Each opens its page.
 *
 *   <BudgetPayments milestones={payments.milestones} />
 */
export function BudgetPayments({
  milestones,
}: {
  readonly milestones: readonly FamilyMilestone[];
}) {
  if (milestones.length === 0) return null;
  return (
    <Panel title="All payments" testID="family-payments">
      <RowList>
        {milestones.map((milestone) => (
          <PaymentRow key={milestone.id} milestone={milestone} />
        ))}
      </RowList>
    </Panel>
  );
}
