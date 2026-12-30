import type { ClientBudget, FamilyPayments } from "@ampm/core";
import { Card, ShareBar, Stack, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { moneyHeadline, moneyParts } from "./family-money";

export interface MoneyOverviewProps {
  readonly budget: ClientBudget;
  readonly payments: FamilyPayments;
}

/**
 * What the wedding comes to and how much of it is paid, over a bar in four parts (App-Budget, Portal-Budget): on
 * the night itself on a phone, on a card at a desk, where the sentence heads the page.
 *
 *   <MoneyOverview budget={budget} payments={payments} />
 */
export function MoneyOverview({ budget, payments }: MoneyOverviewProps) {
  const { isWide } = useWindowClass();
  const { title, of } = moneyHeadline(budget, payments);
  const bar = <ShareBar parts={moneyParts(budget, payments)} testID="budget-parts" />;
  if (!isWide) {
    return (
      <Stack gap={3} testID="budget-overview">
        <Stack gap={1}>
          <Text variant="title" accessibilityRole="header" aria-level={2}>
            {title}
          </Text>
          {of ? (
            <Text weight="semibold" tone="muted">
              {of}
            </Text>
          ) : null}
        </Stack>
        {bar}
      </Stack>
    );
  }
  return (
    <Card className="min-w-0 flex-1 justify-center gap-4 rounded-3xl p-8" testID="budget-overview">
      <Text variant="display" accessibilityRole="header">
        {of ? `${title}, ${of}` : title}
      </Text>
      {bar}
    </Card>
  );
}
