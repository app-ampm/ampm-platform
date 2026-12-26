import { indiaDay, momentInFunction, type DayFunction } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

/*
 * Where something of the wedding's day is, in a form: at one of its functions, or at none. The roster and the incidents ask
 * it the same way.
 */

/** The value for something at no function, such as the desk for guests. */
export const NO_FUNCTION = "none";

export const placeOptions = (
  functions: readonly DayFunction[],
): readonly SelectOption<string>[] => [
  ...functions.map(({ id, name }) => ({ value: id, label: name })),
  { value: NO_FUNCTION, label: "At no function", description: "Such as the desk for guests" },
];

/** The function chosen, as it is sent. */
export const chosenFunction = (place: string): string | null =>
  place === NO_FUNCTION ? null : place;

/** A night that goes on after midnight still belongs to the day it began on, until four. */
const NIGHT_ENDS_MS = 4 * 60 * 60 * 1000;

/** The function of this day that began last, or the day's first; null on a day without one. */
export function functionToday(functions: readonly DayFunction[], now: Date): DayFunction | null {
  const today = indiaDay(new Date(now.getTime() - NIGHT_ENDS_MS));
  const theirs = functions.filter(({ functionDate }) => functionDate === today);
  const hasBegun = (fn: DayFunction): boolean =>
    fn.startTime !== null && momentInFunction(fn, fn.startTime) <= now;
  return theirs.filter(hasBegun).at(-1) ?? theirs[0] ?? null;
}
