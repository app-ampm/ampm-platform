import { useState } from "react";
import { View } from "react-native";

import type { ClientBudget } from "@ampm/core";

import { Panel } from "@/components/panel";
import { useWindowClass } from "@/navigation/use-window-class";

import { BudgetCategory } from "./budget-category";
import { categoryShares } from "./family-money";
import { GetStatement } from "./get-statement";

export interface BudgetCategoriesProps {
  readonly projectId: string;
  readonly budget: ClientBudget;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Where the money goes, category by category, the way AMPM sorts them (App-Budget, Portal-Budget). One opens to its
 * lines; one with a line that waits for the family's yes starts open.
 *
 *   <BudgetCategories projectId={wedding.id} budget={budget} />
 */
export function BudgetCategories({ projectId, budget }: BudgetCategoriesProps) {
  const { isWide } = useWindowClass();
  // Those turned the other way from how they start.
  const [turned, setTurned] = useState(NONE);
  const { lines, byCategory, showsPlanned } = budget;
  const shareOf = categoryShares(budget);
  const toggle = (id: string): void =>
    setTurned((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <Panel
      title={isWide ? "Where it goes" : "What you’ve approved"}
      tone={isWide ? "paper" : "night"}
      trailing={<GetStatement projectId={projectId} />}
      testID="budget-categories"
    >
      <View>
        {byCategory.map((sum) => {
          const { id } = sum.category;
          const own = lines.filter(({ category }) => category.id === id);
          const startsOpen = own.some(({ waitingApprovalId }) => waitingApprovalId !== null);
          return (
            <BudgetCategory
              key={id}
              {...{ projectId, sum, showsPlanned }}
              lines={own}
              share={shareOf(sum)}
              isOpen={turned.has(id) !== startsOpen}
              onToggle={() => toggle(id)}
            />
          );
        })}
      </View>
    </Panel>
  );
}
