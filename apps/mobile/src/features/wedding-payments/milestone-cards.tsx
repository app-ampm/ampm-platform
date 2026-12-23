import {
  clientAmount,
  isPaymentLate,
  type PaymentMilestone,
  type WeddingPayments,
} from "@ampm/core";
import { Card, Icon, MoneyText, Row, Text, type CardTone, type IconName } from "@ampm/ui";
import { View } from "react-native";

import { FIGURE_SIZE } from "@/components/amount-card";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { currentMilestone, milestoneChip, THE_REST } from "./payments.format";

/** Side by side while there is room, one under another on a phone. */
const CARD = "w-full md:w-auto md:min-w-52 md:flex-1";

/** What a card looks like by where its part stands (Admin-Invoices): settled, the one being paid, still to come. */
function lookOf(
  milestone: PaymentMilestone,
  isCurrent: boolean,
): { tone: CardTone; icon: IconName } {
  if (milestone.status === "paid") return { tone: "peacock", icon: "check-circle" };
  if (milestone.status === "waived") return { tone: "night", icon: "minus" };
  if (isPaymentLate(milestone, new Date())) {
    return { tone: isCurrent ? "gold" : "night", icon: "alert-circle" };
  }
  return { tone: isCurrent ? "gold" : "night", icon: isCurrent ? "clock" : "calendar" };
}

interface MilestoneCardProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly position: number;
  readonly isCurrent: boolean;
}

function MilestoneCard({ projectId, milestone, position, isCurrent }: MilestoneCardProps) {
  const link = usePageLink();
  const { id, name, amount } = milestone;
  const { tone, icon } = lookOf(milestone, isCurrent);
  const { label } = milestoneChip(milestone, new Date());
  const spoken = [`Milestone ${position}`, name, amount ? priceText(amount) : THE_REST, label];
  return (
    <Card
      tone={tone}
      className={`${CARD} gap-1.5 rounded-xl md:rounded-3xl`}
      {...link(weddingMilestoneHref(projectId, id))}
      accessibilityLabel={spoken.join(", ")}
      testID={`milestone-card-${id}`}
    >
      <Row gap={2} justify="between" align="center">
        <Text weight="semibold" tone="muted">{`Milestone ${position}`}</Text>
        <Icon name={icon} size="md" />
      </Row>
      {amount ? (
        <MoneyText amount={clientAmount(amount.minor)} variant="title" className={FIGURE_SIZE} />
      ) : (
        <Text variant="title" accessibilityRole="text" className={FIGURE_SIZE}>
          {THE_REST}
        </Text>
      )}
      <Text weight="bold">{name}</Text>
      <Text tone="muted">{label}</Text>
    </Card>
  );
}

export interface MilestoneCardsProps {
  readonly projectId: string;
  readonly payments: Pick<WeddingPayments, "milestones">;
}

/**
 * The parts a client pays in, in the order they fall due (Admin-Invoices): what is paid, the one being paid now, and
 * what is still to come. Each opens its page.
 *
 *   <MilestoneCards projectId={wedding.id} payments={payments} />
 */
export function MilestoneCards({ projectId, payments }: MilestoneCardsProps) {
  const currentId = currentMilestone(payments)?.id;
  return (
    <View className="flex-col flex-wrap gap-3.5 md:flex-row" testID="milestone-cards">
      {payments.milestones.map((milestone, index) => (
        <MilestoneCard
          key={milestone.id}
          projectId={projectId}
          milestone={milestone}
          position={index + 1}
          isCurrent={milestone.id === currentId}
        />
      ))}
    </View>
  );
}
