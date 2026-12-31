import { useState } from "react";

import type { ClientBudget } from "@ampm/core";
import { Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { BudgetCategory } from "./budget-category";

export interface BudgetCategoriesProps {
  readonly projectId: string;
  readonly budget: ClientBudget;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * Where the money goes, category by category, the way AMPM sorts them (ABudget). One opens to its lines, as a category
 * has no page of its own; one with a line that waits for the family's yes starts open.
 *
 *   <BudgetCategories projectId={wedding.id} budget={budget} />
 */
export function BudgetCategories({ projectId, budget }: BudgetCategoriesProps) {
  // Those turned the other way from how they start.
  const [turned, setTurned] = useState(NONE);
  const { lines, byCategory, showsPlanned } = budget;
  const toggle = (id: string): void =>
    setTurned((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return (
    <Section title="Where it goes" testID="budget-categories">
      <RowList>
        {byCategory.map((sum) => {
          const { id } = sum.category;
          const own = lines.filter(({ category }) => category.id === id);
          const startsOpen = own.some(({ waitingApprovalId }) => waitingApprovalId !== null);
          return (
            <BudgetCategory
              key={id}
              {...{ projectId, sum, showsPlanned }}
              lines={own}
              isOpen={turned.has(id) !== startsOpen}
              onToggle={() => toggle(id)}
            />
          );
        })}
      </RowList>
    </Section>
  );
}
