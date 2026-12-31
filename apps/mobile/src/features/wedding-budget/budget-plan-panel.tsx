import type { WeddingBudget } from "@ampm/core";
import { BudgetRooms, BudgetRoomsKey, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { planOf } from "./budget-plan";
import { priceText } from "./budget.format";

const inFull = (minor: number): string => priceText({ minor, currency: "INR" });

/**
 * A wedding's budget as the plan of a house (AFinance): each category a room, the larger the dearer, filling from the
 * floor as the family approves it. The table under it has the same amounts: a screen reader reads that one. Nothing
 * while there are fewer than two rooms to tell apart.
 *
 *   <BudgetPlanPanel budget={budget} />
 */
export function BudgetPlanPanel({
  budget,
}: {
  readonly budget: Pick<WeddingBudget, "byCategory">;
}) {
  const isWide = useLayoutAt("md");
  // What is paid is known for the wedding as a whole, not category by category: no room has gold in it.
  const rooms = planOf(budget, isWide ? "all" : "largest");
  if (rooms.length < 2) return null;
  return (
    <Panel
      title={isWide ? "The budget, as a floor plan" : "Budget by room"}
      trailing={isWide ? <BudgetRoomsKey hasPaid={false} /> : undefined}
      className="gap-4"
      testID="budget-plan-panel"
    >
      <Text className="-mt-1 max-w-xl text-sm">
        A bigger room is more money. It fills from the floor as the family approves.
      </Text>
      <BudgetRooms rooms={rooms} formatAmount={inFull} testID="budget-plan" />
      {isWide ? null : <BudgetRoomsKey hasPaid={false} />}
    </Panel>
  );
}
