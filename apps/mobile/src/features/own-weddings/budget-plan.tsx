import { clientAmount, formatAmount, type ClientBudget } from "@ampm/core";
import { BudgetRooms, Section, useLayoutAt } from "@ampm/ui";

const inFull = (minor: number): string => formatAmount(clientAmount(minor));

/**
 * The family's budget as the plan of a house (ABudget): each category a room, the larger the dearer. A phone has the
 * list alone, as its rooms would be too small to read; so has a budget whose plan AMPM keeps to itself (R7), or of one
 * category. The list with the same amounts stands under it: a screen reader reads that one.
 *
 *   <BudgetPlan budget={budget} />
 */
export function BudgetPlan({ budget }: { readonly budget: ClientBudget }) {
  const isWide = useLayoutAt("md");
  const { byCategory, showsPlanned } = budget;
  // What is paid is known for the wedding as a whole, not category by category: no room has gold in it.
  const rooms = byCategory
    .filter(({ planned }) => planned.minor > 0)
    .map(({ category, planned, approved }) => ({
      id: category.id,
      name: category.name,
      planned: planned.minor,
      approved: approved.minor,
    }));
  if (!isWide || !showsPlanned || rooms.length < 2) return null;
  return (
    <Section
      title="As a floor plan"
      lead="A bigger room is more money. The part with lines is what you’ve approved."
    >
      <BudgetRooms rooms={rooms} formatAmount={inFull} testID="budget-plan" />
    </Section>
  );
}
