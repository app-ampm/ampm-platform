import type { ClientBudget } from "@ampm/core";
import { Artwork, Icon, ProgressBar, Row, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { categoryDrawing } from "./budget-art";
import { priceOf } from "./family-budget.format";
import { shortOr, type CategoryShare } from "./family-money";

export interface BudgetCategoryHeadProps {
  readonly sum: ClientBudget["byCategory"][number];
  readonly share: CategoryShare;
  readonly showsPlanned: boolean;
  readonly isOpen: boolean;
}

const Chevron = ({ isOpen }: Pick<BudgetCategoryHeadProps, "isOpen">) => (
  <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="sm" />
);

/** One line at a desk (Portal-Budget): a drawing, the name, the bar with a line at what is planned, "₹14.2 L of ₹24 L". */
function DeskHead({ sum, share, showsPlanned, isOpen }: BudgetCategoryHeadProps) {
  const { category, approved, planned } = sum;
  return (
    <Row gap={4.5} align="center">
      <Artwork name={categoryDrawing(category.name)} className="h-12 w-14 rounded" />
      <Text weight="bold" className="w-52">
        {category.name}
      </Text>
      <ProgressBar
        value={share.value}
        mark={share.mark}
        size="xl"
        label={category.name}
        valueText={share.words}
        className="w-auto min-w-0 flex-1"
      />
      <Row gap={3} align="center">
        <Text
          weight="extrabold"
          tone={approved.minor > 0 ? "primary" : "muted"}
          align="right"
          className="w-20"
        >
          {shortOr(approved, "Not yet")}
        </Text>
        {showsPlanned ? (
          <Text tone="muted" className="w-20 text-md">{`of ${shortOr(planned, "–")}`}</Text>
        ) : null}
      </Row>
      <Chevron isOpen={isOpen} />
    </Row>
  );
}

/**
 * How one category of the budget stands: on one line at a desk, and on a phone the name and the amount over a bar of
 * how much of its plan is approved (App-Budget).
 *
 *   <BudgetCategoryHead sum={sum} share={share} showsPlanned={showsPlanned} isOpen={isOpen} />
 */
export function BudgetCategoryHead(props: BudgetCategoryHeadProps) {
  const { isWide } = useWindowClass();
  if (isWide) return <DeskHead {...props} />;
  const { sum, share, isOpen } = props;
  const { category, approved } = sum;
  return (
    <>
      <Row gap={2} align="center">
        <Text weight="semibold" className="min-w-0 flex-1">
          {category.name}
        </Text>
        <Text weight="extrabold">{approved.minor > 0 ? priceOf(approved) : "Not yet"}</Text>
        <Chevron isOpen={isOpen} />
      </Row>
      <ProgressBar value={share.ofOwn} label={category.name} valueText={share.words} />
    </>
  );
}
