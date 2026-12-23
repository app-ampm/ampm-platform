import { clientAmount, type Money } from "@ampm/core";
import { InternalFigure, MoneyText, Text } from "@ampm/ui";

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
  if (!amount) return <Text tone="muted">{none}</Text>;
  return (
    <MoneyText
      amount={clientAmount(amount.minor)}
      variant="body"
      weight={isStrong ? "extrabold" : "semibold"}
    />
  );
}

/** What some lines come to, in bold; the quiet words while that is nothing. */
export const SumPrice = ({ amount, none }: { readonly amount: Money; readonly none: string }) => (
  <Price amount={amount.minor > 0 ? amount : null} none={none} isStrong />
);

/** What something costs AMPM, boxed; a dash while nobody has said. */
export function Cost({ amount }: { readonly amount: Money | null }) {
  return amount ? (
    <InternalFigure>{costText(amount)}</InternalFigure>
  ) : (
    <Text tone="muted" accessibilityLabel="No cost yet">
      —
    </Text>
  );
}

/** Both in one box, with the words the table has over its columns; nothing while nobody has said a cost. */
export function CostAndMargin({ cost, marginPercent }: Pick<LineCosts, "cost" | "marginPercent">) {
  if (!cost) return null;
  const left = marginPercent === null ? "" : `, ${percentText(marginPercent)} margin`;
  return <InternalFigure>{`Our cost ${costText(cost)}${left}`}</InternalFigure>;
}

/** What AMPM keeps of it, as a part of the price. */
export function Margin({ percent }: { readonly percent: number | null }) {
  return percent === null ? null : <InternalFigure>{percentText(percent)}</InternalFigure>;
}
