import { View } from "react-native";

import { clientAmount, isPaymentLate, type FamilyMilestone } from "@ampm/core";
import { Card, Icon, MoneyText, Row, Text, type CardTone, type IconName } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { paymentCardDay, priceText, THE_REST } from "./family-payment.format";
import { paymentHref } from "./own-wedding.format";

/** Side by side while there is room, one under another on a phone. */
const CARD = "w-full gap-1 rounded-xl p-4.5 md:w-auto md:min-w-48 md:flex-1 md:rounded-3xl md:p-5";

/** Settled, the one that waits, or still to come (Portal-Budget). */
function lookOf(
  milestone: FamilyMilestone,
  isWaiting: boolean,
): { tone: CardTone; icon: IconName } {
  if (milestone.status === "paid") return { tone: "peacock", icon: "check" };
  if (milestone.status === "waived") return { tone: "night", icon: "minus" };
  if (isPaymentLate(milestone, new Date()) && !milestone.saidPaidAt) {
    return { tone: isWaiting ? "gold" : "night", icon: "alert-circle" };
  }
  return { tone: isWaiting && !milestone.saidPaidAt ? "gold" : "night", icon: "clock" };
}

interface PaymentCardProps {
  readonly milestone: FamilyMilestone;
  readonly isWaiting: boolean;
}

function PaymentCard({ milestone, isWaiting }: PaymentCardProps) {
  const link = usePageLink();
  const { id, name, amount } = milestone;
  const { tone, icon } = lookOf(milestone, isWaiting);
  const day = paymentCardDay(milestone, new Date());
  return (
    <Card
      tone={tone}
      className={CARD}
      {...link(paymentHref(id))}
      accessibilityLabel={[name, amount ? priceText(amount) : THE_REST, day].join(", ")}
      testID={`family-payment-${id}`}
    >
      <Row gap={2} justify="between" align="start">
        <Text weight="semibold" className="min-w-0 flex-1">
          {name}
        </Text>
        <Icon name={icon} size="md" />
      </Row>
      {amount ? (
        <MoneyText amount={clientAmount(amount.minor)} variant="heading" />
      ) : (
        <Text variant="heading" accessibilityRole="text">
          {THE_REST}
        </Text>
      )}
      <Text tone="muted">{day}</Text>
    </Card>
  );
}

export interface PaymentCardsProps {
  readonly milestones: readonly FamilyMilestone[];
  /** The one the page asks them to pay; it stands out from the others. */
  readonly waitingId: string | undefined;
}

/**
 * Every payment for the wedding in the order they fall due (Portal-Budget): what is paid, the one that waits, and
 * what is still to come. Each opens its page.
 *
 *   <PaymentCards milestones={payments.milestones} waitingId={waiting?.id} />
 */
export function PaymentCards({ milestones, waitingId }: PaymentCardsProps) {
  return (
    <View className="gap-2.5 md:flex-row md:flex-wrap md:gap-3" testID="family-payments">
      {milestones.map((milestone) => (
        <PaymentCard
          key={milestone.id}
          milestone={milestone}
          isWaiting={milestone.id === waitingId}
        />
      ))}
    </View>
  );
}
