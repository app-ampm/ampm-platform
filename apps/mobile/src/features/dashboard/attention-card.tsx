import { View } from "react-native";

import { Button, Card, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import type { DashboardCard } from "./dashboard.format";

export interface AttentionCardProps {
  /** What needs someone now; undefined when nothing does, and the card says so. */
  readonly card: DashboardCard | undefined;
}

/**
 * The first card of the day on the home without the team's new look: ivory with the one thing that needs someone now and the button
 * that opens it, or a panel when nothing is waiting.
 *
 *   <AttentionCard card={cards.find(({ key }) => key === attention)} />
 */
export function AttentionCard({ card }: AttentionCardProps) {
  const link = usePageLink();
  return (
    <Card
      tone={card ? "ivory" : "night"}
      padding="none"
      className="flex-1 flex-row items-center gap-4 p-5 md:min-h-56 md:gap-5 md:px-8 md:py-7"
      testID={card ? `dashboard-card-${card.key}` : "dashboard-all-answered"}
    >
      <View className="min-w-0 flex-1 gap-2.5">
        <Text variant="heading" accessibilityRole="header" className="text-2xl md:text-4xl">
          {card?.title ?? "Everyone has an answer"}
        </Text>
        <Text>{card ? `${card.detail}.` : "No family is waiting on us right now."}</Text>
        {card ? (
          <Button
            variant="ink"
            {...link(card.href)}
            className="mt-1"
            testID="dashboard-attention-open"
          >
            {card.action}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
