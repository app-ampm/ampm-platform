import { View } from "react-native";

import { clientAmount, formatAmount, type ClientBudget, type FamilyPayments } from "@ampm/core";
import { cn, Text, useLargeText } from "@ampm/ui";

import { moneyParts, type MoneyPart, type MoneyPartTone } from "./family-money";

const FILL: Readonly<Record<MoneyPartTone, string>> = {
  paid: "bg-brand",
  due: "bg-primary",
  later: "bg-field-edge",
  open: "border border-strong",
};

/** What one colour stands for, and how much of it there is: said in words too, as the bar itself is not. */
function PartKey({ part: { tone, label, value } }: { readonly part: MoneyPart }) {
  const amount = formatAmount(clientAmount(value));
  // Large text: two beside each other would cut an amount in two.
  const isLarge = useLargeText();
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={`${label}, ${amount}`}
      className={cn("pr-3", isLarge ? "w-full" : "w-1/2 md:w-1/4")}
    >
      <View className="flex-row items-center gap-2">
        <View className={cn("h-3 w-3 shrink-0 rounded-xs", FILL[tone])} />
        <Text className="shrink text-sm">{label}</Text>
      </View>
      <Text weight="semibold" tone="primary" className="text-lg">
        {amount}
      </Text>
    </View>
  );
}

export interface BudgetBarProps {
  readonly budget: ClientBudget;
  readonly payments: FamilyPayments;
}

/**
 * The whole budget as one bar (ABudget): what is paid, due, approved for later and not decided, each as wide as its
 * share, with its amount under it.
 *
 *   <BudgetBar budget={budget} payments={payments} />
 */
export function BudgetBar({ budget, payments }: BudgetBarProps) {
  const parts = moneyParts(budget, payments, new Date());
  if (parts.length === 0) return null;
  return (
    <View className="gap-4" testID="budget-parts">
      <View className="h-6.5 flex-row gap-1" aria-hidden>
        {parts.map(({ tone, value }) => (
          <View
            key={tone}
            className={cn("h-full min-w-1.5 rounded-xs", FILL[tone])}
            // Each part's width is its share of the whole.
            style={{ flexGrow: value, flexBasis: 0 }}
          />
        ))}
      </View>
      <View role="list" className="flex-row flex-wrap gap-y-3.5">
        {parts.map((part) => (
          <PartKey key={part.tone} part={part} />
        ))}
      </View>
    </View>
  );
}
