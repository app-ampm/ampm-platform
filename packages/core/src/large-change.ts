import type { PricedLine } from "./budget-sums";
import type { BudgetLineInternalView } from "./schemas/budget";
import type { Money } from "./schemas/common";
import type { ChangeLimits } from "./schemas/large-changes";

/*
 * When a money change of a wedding is a large one (A-25, R18, AC-25.2). Amounts are whole paise and the limits
 * whole percentages, so nothing is rounded before it is decided; only what a person reads is.
 */

const inr = (minor: number): Money => ({ minor, currency: "INR" });

/** A change of so much, on what stood before it. */
export interface MoneyShift {
  /** Below zero when it goes down. */
  readonly change: Money;
  readonly base: Money;
}

/**
 * Whether a change comes to at least this much of what it is a change of. Anything is a large change of nothing.
 *
 * @example
 * reaches({ change: inr(6_00), base: inr(100_00) }, 5); // true
 */
export const reaches = ({ change, base }: MoneyShift, percent: number): boolean =>
  change.minor !== 0 && Math.abs(change.minor) * 100 >= base.minor * percent;

/** Whether it goes beyond this much, so that a limit "above 15%" leaves 15% itself alone. */
const passes = ({ change, base }: MoneyShift, percent: number): boolean =>
  Math.abs(change.minor) * 100 > base.minor * percent;

/**
 * How much of what stood before it a change is, to one decimal and without its direction; null when nothing did.
 *
 * @example
 * shiftPercent({ change: inr(-6_00), base: inr(100_00) }); // 6
 */
export function shiftPercent({ change, base }: MoneyShift): number | null {
  if (base.minor === 0) return null;
  return Math.round((Math.abs(change.minor) / base.minor) * 1000) / 10;
}

/** A line of a wedding's budget and whether its family is being asked, or is about to be. */
export interface AskedLine extends PricedLine {
  readonly isAsked: boolean;
  /** What AMPM said yes to adding, or taking off, at the family's own request: decided already. */
  readonly promised: readonly { readonly amount: Money }[];
}

const dearer = (a: Money | null, b: Money): Money => (a !== null && a.minor >= b.minor ? a : b);

/**
 * A line of the budget with what its family is being asked to pay for it: the amount about to be put to them (`now`),
 * the dearest of the vendors they are choosing between, or the plan while they decide on that.
 *
 * @example
 * askedShift(budget.lines.map((line) => askedLine(line)));
 */
export function askedLine(line: BudgetLineInternalView, now: Money | null = null): AskedLine {
  const vendors = line.vendorsAsked.map(({ amount }) => amount);
  const asked = now ?? vendors.reduce<Money | null>(dearer, null);
  if (asked === null) return { ...line, isAsked: line.status === "proposed" };
  return { ...line, estimate: asked, isAsked: true };
}

/**
 * What a wedding comes to: each line as agreed or, where it is not yet, as planned.
 *
 * @example
 * wholeBudget(budget.lines); // what a percentage "of the whole budget" is measured against
 */
export const wholeBudget = (lines: readonly PricedLine[]): Money =>
  inr(lines.reduce((sum, { approved, estimate }) => sum + ((approved ?? estimate)?.minor ?? 0), 0));

/** What a yes would change of an amount already agreed to; null for a line that is not asked about, or is new. */
function askedOf({ approved, estimate, isAsked, promised }: AskedLine): MoneyShift | null {
  if (approved === null || estimate === null || !isAsked) return null;
  const decided = promised.reduce((sum, { amount }) => sum + amount.minor, approved.minor);
  return { change: inr(estimate.minor - decided), base: inr(Math.max(decided, 0)) };
}

/**
 * What the family would change of the whole budget, as agreed or, where it is not yet, as planned, by saying yes
 * to all it is asked. What it agrees to for the first time is new, not a change, and what AMPM promised it has
 * been decided on.
 *
 * @example
 * needsSuperAdmin(askedShift(lines), limits);
 */
export function askedShift(lines: readonly AskedLine[]): MoneyShift {
  const change = lines.reduce((sum, line) => sum + (askedOf(line)?.change.minor ?? 0), 0);
  return { change: inr(change), base: wholeBudget(lines) };
}

/** Whether only a Super Admin may put this change to the family, or say yes to it (R18). */
export const needsSuperAdmin = (
  shift: MoneyShift,
  { seniorPercent }: Pick<ChangeLimits, "seniorPercent">,
): boolean => shift.base.minor > 0 && passes(shift, seniorPercent);

/**
 * Whether the family's yes to what it is asked would be a large change: of one line, or of the whole budget.
 *
 * @example
 * isLargeAsk(lines, limits); // so say that everyone it touches will look again
 */
export function isLargeAsk(lines: readonly AskedLine[], limits: ChangeLimits): boolean {
  const total = askedShift(lines);
  return (
    (total.base.minor > 0 && reaches(total, limits.totalPercent)) ||
    lines.some((line) => {
      const shift = askedOf(line);
      return shift !== null && reaches(shift, limits.linePercent);
    })
  );
}

/** What a change a family asks for would cost, against the line it falls on and the whole budget. */
export interface CostedChange {
  readonly amount: Money;
  /** What the family agreed to for that line; null while it has not. */
  readonly line: Money | null;
  /** The whole budget, as agreed or, where it is not yet, as planned. */
  readonly total: Money;
}

/** How far a costed change goes. */
export interface CostStanding {
  /** Of its line, to one decimal; null while the family has agreed to nothing for it. */
  readonly ofLine: number | null;
  /** Of the whole budget; null while there is none. */
  readonly ofTotal: number | null;
  /** Beyond one of the limits, so whoever it touches looks again. */
  readonly isLarge: boolean;
  readonly needsSuperAdmin: boolean;
}

/**
 * How far a change that a family asks for goes, on its line and on the whole budget. The API decides by it, and
 * the page says it.
 *
 * @example
 * costStanding({ amount, line: line.approved, total }, limits).isLarge;
 */
export function costStanding(
  { amount, line, total }: CostedChange,
  limits: ChangeLimits,
): CostStanding {
  const onLine = line === null ? null : { change: amount, base: line };
  const onTotal = { change: amount, base: total };
  const isSenior = needsSuperAdmin(onTotal, limits);
  return {
    ofLine: onLine && shiftPercent(onLine),
    ofTotal: shiftPercent(onTotal),
    isLarge:
      isSenior ||
      (onLine !== null && reaches(onLine, limits.linePercent)) ||
      (total.minor > 0 && reaches(onTotal, limits.totalPercent)),
    needsSuperAdmin: isSenior,
  };
}
