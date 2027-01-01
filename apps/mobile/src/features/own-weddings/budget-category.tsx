import type { BudgetLineClientView, ClientBudget } from "@ampm/core";
import { cn, focusRingStyles, Icon, ListItem, Text } from "@ampm/ui";
import { Pressable, View } from "react-native";

import { WaitingWords } from "@/components/waiting-words";
import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";
import { usePageLink } from "@/navigation/use-page-link";

import { lineAmountWords } from "./family-budget.format";
import { categoryWords } from "./family-money";
import { budgetLineHref } from "./own-wedding.format";

export interface BudgetCategoryProps {
  readonly projectId: string;
  readonly sum: ClientBudget["byCategory"][number];
  readonly showsPlanned: boolean;
  /** What is in it. */
  readonly lines: readonly BudgetLineClientView[];
  readonly isOpen: boolean;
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
      footer={line.waitingApprovalId ? <WaitingWords>Needs your answer</WaitingWords> : undefined}
      showChevron
      {...link(budgetLineHref(projectId, line.id))}
      testID={`family-line-${line.id}`}
    />
  );
}

type HeadProps = Pick<BudgetCategoryProps, "sum" | "showsPlanned" | "isOpen"> & {
  /** One of its lines waits for them. */
  readonly isAsked: boolean;
};

/** Its name over how it stands, and the amount at the end (ABudget's "Where it goes"). */
function Head({ sum, showsPlanned, isOpen, isAsked }: HeadProps) {
  const { amount, standing } = categoryWords(sum, showsPlanned);
  return (
    <>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="semibold" tone="primary" className="text-md">
          {sum.category.name}
        </Text>
        {isAsked ? (
          <WaitingWords>Waiting for your answer</WaitingWords>
        ) : (
          <Text className="text-sm">{standing}</Text>
        )}
      </View>
      <Text weight="semibold" tone="primary" className="shrink-0 text-sm">
        {amount}
      </Text>
      <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="sm" tone="accent" />
    </>
  );
}

/**
 * One category of the budget: how it stands beside what is planned, and its lines once it is opened, each with
 * a page of its own (ABudget).
 *
 *   <BudgetCategory projectId={id} sum={sum} lines={lines} … isOpen={isOpen} onToggle={toggle} />
 */
export function BudgetCategory(props: BudgetCategoryProps) {
  const { projectId, sum, showsPlanned, lines, isOpen, onToggle } = props;
  const { id, name } = sum.category;
  const isAsked = lines.some(({ waitingApprovalId }) => waitingApprovalId !== null);
  return (
    <View testID={`budget-category-${id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${categoryWords(sum, showsPlanned).spoken}`}
        aria-expanded={isOpen}
        onPress={onToggle}
        className={cn(
          "min-h-17 flex-row items-center gap-4 border-t border-subtle py-2.5",
          focusRingStyles,
        )}
        testID={`budget-category-${id}-open`}
      >
        <Head {...{ sum, showsPlanned, isOpen, isAsked }} />
      </Pressable>
      {isOpen ? (
        <View role="list" className="pl-5 md:pl-8">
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
