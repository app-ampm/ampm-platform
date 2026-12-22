import { View } from "react-native";

import { ArchImage, Button, Card, Text, useLayoutAt } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import type { DashboardCard } from "./dashboard.format";

export interface AttentionCardProps {
  /** What needs someone now; undefined when nothing does, and the card says so. */
  readonly card: DashboardCard | undefined;
}

/** The garden in its arch: whole at a desk, smaller beside a phone's words. */
function GardenArch({ edge }: { readonly edge: "gold" | "pearl" }) {
  const isWide = useLayoutAt("md");
  return isWide ? (
    <ArchImage scene="garden" width={170} height={184} edge={edge} />
  ) : (
    <ArchImage scene="garden" width={92} height={106} edge={edge} />
  );
}

/**
 * The first card of the day (Admin-Home): gold with the one thing that needs someone now and the button
 * that opens it, or deep peacock when nothing is waiting.
 *
 *   <AttentionCard card={cards.find(({ key }) => key === attention)} />
 */
export function AttentionCard({ card }: AttentionCardProps) {
  const link = usePageLink();
  return (
    <Card
      tone={card ? "gold" : "peacock"}
      className="flex-1 flex-row items-center gap-4 p-5 md:min-h-56 md:gap-5 md:px-7 md:py-6"
      testID={card ? `dashboard-card-${card.key}` : "dashboard-all-answered"}
    >
      <View className="min-w-0 flex-1 gap-2.5">
        <Text variant="heading" accessibilityRole="header" className="text-2xl md:text-4xl">
          {card?.title ?? "Everyone has an answer"}
        </Text>
        <Text weight="semibold" className="md:text-lg">
          {card ? `${card.detail}.` : "No family is waiting on us right now."}
        </Text>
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
      <GardenArch edge={card ? "gold" : "pearl"} />
    </Card>
  );
}
