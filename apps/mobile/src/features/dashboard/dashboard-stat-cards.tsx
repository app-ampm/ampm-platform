import { useRouter } from "expo-router";

import { Card, Grid, Stat } from "@ampm/ui";

import type { DashboardCard, DashboardCardKey } from "./dashboard.format";

/**
 * T1's row of stat cards: each counts one list and opens it, filtered to what it counts. The card that
 * needs someone now is gold (overdue chats, else enquiries waiting on AMPM); the rest are glass. Two a
 * row on a phone and a tablet, four from 1024.
 *
 *   <DashboardStatCards cards={dashboardCards(data, chats, areas)} attention={attentionCard(data, chats)} />
 */
export function DashboardStatCards({
  cards,
  attention,
}: {
  readonly cards: readonly DashboardCard[];
  readonly attention: DashboardCardKey | null;
}) {
  const router = useRouter();
  return (
    <Grid columns={{ base: 2, md: 2, lg: 4 }} testID="dashboard-cards">
      {cards.map((card) => {
        const isGold = card.key === attention;
        return (
          <Card
            key={card.key}
            tone={isGold ? "gold" : "glass"}
            onPress={() => router.push(card.href)}
            accessibilityLabel={`${card.label}: ${card.value}, ${card.caption}. Open the list`}
            testID={`dashboard-card-${card.key}`}
          >
            <Stat
              label={card.label}
              value={card.value}
              caption={card.caption}
              detailTone={isGold ? "brand" : "muted"}
            />
          </Card>
        );
      })}
    </Grid>
  );
}
