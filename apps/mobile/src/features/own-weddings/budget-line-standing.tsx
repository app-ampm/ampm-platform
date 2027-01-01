import type { ClientBudgetLine } from "@ampm/core";
import { ProgressBar, Section, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { familyStanding, lineFigures } from "./family-budget.format";

/**
 * One line of the budget while nothing about it waits for them (ABudgetLine): how much of what is planned is approved,
 * and how it came to that.
 *
 *   <BudgetLineStanding found={found} />
 */
export function BudgetLineStanding({ found }: { readonly found: ClientBudgetLine }) {
  const { approved, estimate } = found.line;
  const hasBoth = approved !== null && estimate !== null && estimate.minor > 0;
  return (
    <Section title="Where it stands" testID="budget-standing">
      <Text className="text-md">{familyStanding(found, new Date())}</Text>
      {hasBoth ? (
        <ProgressBar
          value={approved.minor / estimate.minor}
          size="lg"
          label="Approved of what is planned"
        />
      ) : null}
      <FactRows items={lineFigures(found)} />
    </Section>
  );
}
