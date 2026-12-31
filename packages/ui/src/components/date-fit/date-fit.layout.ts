import { addDays, isIsoDate } from "@ampm/core";

/** A few days, either side: what "we can move by a few days" is drawn as. */
export const FEW_DAYS = 3;

/** A night asked for, one that would also work, or any other day. */
export type FitKind = "night" | "also" | "other";

export interface FitDay {
  readonly day: string;
  readonly kind: FitKind;
}

export interface NightsAsked {
  /** The first and the last night, "2027-11-19". */
  readonly from: string;
  readonly to: string;
  readonly isFlexible: boolean;
  /** No day before this one would work: today. */
  readonly earliest: string;
}

const DAY_MS = 86_400_000;

/** How many nights there are from the first to the last; 0 while either is missing or they run backwards. */
export function nightsBetween({ from, to }: Pick<NightsAsked, "from" | "to">): number {
  if (!isIsoDate(from) || !isIsoDate(to)) return 0;
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1);
}

function kindOf(day: string, { from, to, isFlexible, earliest }: NightsAsked): FitKind {
  if (day >= from && day <= to) return "night";
  if (!isFlexible || day < earliest) return "other";
  return day >= addDays(from, -FEW_DAYS) && day <= addDays(to, FEW_DAYS) ? "also" : "other";
}

/**
 * The days to draw, the nights in the middle of them. None while there are no dates, and none for a stay too long to
 * stand between other days.
 *
 * @example
 * fitDays({ from: "2027-11-19", to: "2027-11-21", isFlexible: true, earliest: "2027-01-01" }, 9)[0]; // the 16th, "also"
 */
export function fitDays(asked: NightsAsked, slots: number): readonly FitDay[] {
  const nights = nightsBetween(asked);
  if (nights === 0 || nights > slots - 2) return [];
  const first = addDays(asked.from, -Math.floor((slots - nights) / 2));
  return Array.from({ length: slots }, (_, index) => {
    const day = addDays(first, index);
    return { day, kind: kindOf(day, asked) };
  });
}
