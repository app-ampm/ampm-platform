import { clientAmount, type Money } from "@ampm/core";
import { InternalFigure, MoneyText, Text, uiCopy } from "@ampm/ui";

import type { LineCosts } from "./budget-groups";
import { costText, percentText } from "./budget.format";

interface PriceProps {
  readonly amount: Money | null;
  /** What stands there while there is none: "Not yet", "No amount". */
  readonly none: string;
  readonly isStrong?: boolean | undefined;
}

/** An amount the family may read, in a cell; a few quiet words while there is none. */
export function Price({ amount, none, isStrong = false }: PriceProps) {
  if (!amount) {
    return (
      <Text tone="muted" className="text-md">
        {none}
      </Text>
    );
  }
  return (
    <MoneyText
      amount={clientAmount(amount.minor)}
      variant="body"
      weight={isStrong ? "semibold" : "normal"}
      className="text-md"
    />
  );
}

/** What some lines come to, in bold; the quiet words while that is nothing. */
export const SumPrice = ({ amount, none }: { readonly amount: Money; readonly none: string }) => (
  <Price amount={amount.minor > 0 ? amount : null} none={none} isStrong />
);

interface CostProps {
  readonly amount: Money | null;
  /** What the dash that stands for none says to a screen reader. */
  readonly none?: string | undefined;
}

/** One of AMPM's own figures in a column whose heading has the lock: in gold ink, and read out as the team's own. */
const OwnFigure = ({ children }: { readonly children: string }) => (
  <Text
    tone="inherit"
    accessibilityLabel={uiCopy.internalPanel.figure(children)}
    className="text-md tabular-nums text-internal-ink"
  >
    {children}
  </Text>
);

/** What something costs AMPM, in a column of a table; a dash while nobody has said. */
export function Cost({ amount, none = "No cost yet" }: CostProps) {
  return amount ? (
    <OwnFigure>{costText(amount)}</OwnFigure>
  ) : (
    <Text tone="muted" accessibilityLabel={none} className="text-md">
      —
    </Text>
  );
}

/** What was spent so far, the same way; a dash before the first of it. */
export const Spent = ({ amount }: { readonly amount: Money }) => (
  <Cost amount={amount.minor > 0 ? amount : null} none="Nothing spent yet" />
);

/** All of it in words, as the table has it over its columns: boxes of their own for the cost and what was spent. */
export function CostAndMargin({
  cost,
  spent,
  marginPercent,
}: Pick<LineCosts, "cost" | "spent" | "marginPercent">) {
  const left = marginPercent === null ? "" : `, ${percentText(marginPercent)} margin`;
  return (
    <>
      {cost ? <InternalFigure>{`Our cost ${costText(cost)}${left}`}</InternalFigure> : null}
      {spent.minor > 0 ? <InternalFigure>{`${costText(spent)} spent`}</InternalFigure> : null}
    </>
  );
}

/** What AMPM keeps of it, as a part of the price. */
export function Margin({ percent }: { readonly percent: number | null }) {
  return percent === null ? null : <OwnFigure>{percentText(percent)}</OwnFigure>;
}
