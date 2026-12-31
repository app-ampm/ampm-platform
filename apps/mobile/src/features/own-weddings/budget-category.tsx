import type { BudgetLineClientView } from "@ampm/core";
import { ListItem, StatusChip } from "@ampm/ui";
import { Pressable, View } from "react-native";

import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";
import { usePageLink } from "@/navigation/use-page-link";

import { BudgetCategoryHead, type BudgetCategoryHeadProps } from "./budget-category-head";
import { lineAmountWords } from "./family-budget.format";
import { budgetLineHref } from "./own-wedding.format";

export interface BudgetCategoryProps extends BudgetCategoryHeadProps {
  readonly projectId: string;
  /** What is in it. */
  readonly lines: readonly BudgetLineClientView[];
  readonly onToggle: () => void;
}

interface CategoryLineProps extends Pick<BudgetCategoryProps, "projectId" | "showsPlanned"> {
  readonly line: BudgetLineClientView;
}

function CategoryLine({ projectId, line, showsPlanned }: CategoryLineProps) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={line.title}
      titleLines={2}
      subtitle={line.function?.name ?? WHOLE_WEDDING}
      meta={lineAmountWords(line, showsPlanned)}
      footer={
        line.waitingApprovalId ? <StatusChip tone="danger" label="Needs your answer" /> : undefined
      }
      showChevron
      {...link(budgetLineHref(projectId, line.id))}
      testID={`family-line-${line.id}`}
    />
  );
}

/**
 * One category of the budget: how much is approved beside what is planned, and its lines once it is opened, each with
 * a page of its own (App-Budget, Portal-Budget).
 *
 *   <BudgetCategory projectId={id} sum={sum} share={share} lines={lines} … isOpen={isOpen} onToggle={toggle} />
 */
export function BudgetCategory({ projectId, lines, onToggle, ...head }: BudgetCategoryProps) {
  const { sum, share, isOpen, showsPlanned } = head;
  const { id, name } = sum.category;
  return (
    <View className="border-t border-subtle" testID={`budget-category-${id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${share.words}`}
        aria-expanded={isOpen}
        onPress={onToggle}
        className="min-h-touch justify-center gap-1.5 py-3 md:py-4"
        testID={`budget-category-${id}-open`}
      >
        <BudgetCategoryHead {...head} />
      </Pressable>
      {isOpen ? (
        <View role="list" className="pb-2 md:pl-18">
          {lines.map((line) => (
            <View key={line.id} role="listitem">
              <CategoryLine {...{ projectId, line, showsPlanned }} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
