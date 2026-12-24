import {
  askedLine,
  askedShift,
  isLargeAsk,
  needsSuperAdmin,
  shiftPercent,
  type BudgetLineInternalView,
  type Money,
  type WeddingBudget,
} from "@ampm/core";

import { percentText } from "./budget.format";

/*
 * How far the lines about to be put to a family go (R18, AC-25.2, D-327), said before they are sent. The API weighs
 * them again and decides. No fetching.
 */

export interface AskedSize {
  /** Only a Super Admin may ask it, and the reader is none. */
  readonly isBlocked: boolean;
  readonly title: string;
  readonly text: string;
}

const LOOK_AGAIN = "Once they say yes, everyone it touches is asked to look again.";

/** The family is asked about it now: the amount planned, or what vendors would do it for (D-332). */
const isDeciding = (line: BudgetLineInternalView): boolean => askedLine(line).isAsked;

/** What each line is put to them at; the planned amount where nothing is said. */
type Prices = ReadonlyMap<string, Money>;
const AS_PLANNED: Prices = new Map();

/**
 * What to say of asking about these lines: that it is a large change, or one that only a Super Admin asks. Null
 * for one that is neither. `prices` has a line's amount where it isn't the one planned, as a vendor's price is.
 *
 * @example
 * askedSize(budget, [line.id], false)?.isBlocked; // whether to stop the button
 */
export function askedSize(
  { lines, limits }: Pick<WeddingBudget, "lines" | "limits">,
  lineIds: readonly string[],
  decidesVeryLarge: boolean,
  prices: Prices = AS_PLANNED,
): AskedSize | null {
  const chosen = new Set(lineIds);
  if (chosen.size === 0) return null;
  // What they are deciding on already counts with it, whoever asked them.
  const asked = lines.map((line) => ({
    line: askedLine(line, prices.get(line.id) ?? null),
    isChosen: chosen.has(line.id),
  }));
  const together = askedShift(
    asked.map(({ line, isChosen }) => ({ ...line, isAsked: line.isAsked || isChosen })),
  );
  const percent = percentText(shiftPercent(together) ?? 0);
  if (needsSuperAdmin(together, limits)) {
    if (decidesVeryLarge) {
      return {
        isBlocked: false,
        title: `This moves the whole budget by ${percent}`,
        text: LOOK_AGAIN,
      };
    }
    const isWithOthers = lines.some(
      (line) => isDeciding(line) && line.approved !== null && !chosen.has(line.id),
    );
    const what = isWithOthers ? "With what they’re deciding on already, it" : "It";
    return {
      isBlocked: true,
      title: "A Super Admin has to ask this",
      text: `${what} moves the whole budget by ${percent}. Above ${percentText(limits.seniorPercent)}, a Super Admin asks the family.`,
    };
  }
  const own = asked.map(({ line, isChosen }) => ({ ...line, isAsked: isChosen }));
  if (!isLargeAsk(own, limits)) return null;
  return { isBlocked: false, title: "This is a large change", text: LOOK_AGAIN };
}
