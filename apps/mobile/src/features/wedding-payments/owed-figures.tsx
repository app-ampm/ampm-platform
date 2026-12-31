import type { PaymentsViews } from "@ampm/core";

import { PageFigures, type PageFigure } from "@/components/page-figures";
import { costText, priceText } from "@/features/wedding-budget/budget.format";

import { owedSums } from "./owed.format";

export interface OwedFiguresProps {
  /** What families owe; undefined for whoever does not read it, or while it can't be read: its list says so. */
  readonly clients: PaymentsViews | undefined;
  /** What AMPM owes, the same way. */
  readonly suppliers: PaymentsViews | undefined;
}

/** What is due within 30 days, and what of it is late under it. */
function figureOf(views: PaymentsViews, textOf: typeof priceText) {
  const { both, late } = owedSums(views);
  const isLate = late.minor > 0;
  const lateNote =
    late.minor === both.minor ? "All of it is late" : `${textOf(late)} of it is late`;
  return { value: textOf(both), note: isLate ? lateNote : "In the next 30 days", isLate };
}

/**
 * What is coming in and what is to be paid over every wedding, each for those who read the list under it.
 *
 *   <OwedFigures clients={clients} suppliers={undefined} />
 */
export function OwedFigures({ clients, suppliers }: OwedFiguresProps) {
  const figures: PageFigure[] = [];
  if (clients) figures.push({ key: "in", label: "Coming in", ...figureOf(clients, priceText) });
  if (suppliers) {
    const out = figureOf(suppliers, costText);
    figures.push({ key: "out", label: "Going out", ...out, isInternal: true });
  }
  return figures.length > 0 ? <PageFigures figures={figures} testID="owed-figures" /> : null;
}
