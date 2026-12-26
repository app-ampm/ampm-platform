import { WEDDINGS_FEATURE } from "./features";

/*
 * The wedding day's switch, apart from the weddings' (`features.ts`), as the guest list's is (D-351): nobody needs it
 * before they are signed in.
 */

/**
 * The feature switch that opens the wedding day (phase 4, D-399): readiness, the run of show, the roster, incidents and
 * closing a wedding. It does nothing while weddings are off.
 */
export const WEDDING_DAY_FEATURE = "wedding_day";

/**
 * Whether the wedding day is open: its own switch and the weddings', both.
 *
 * @example
 * isWeddingDayOn({ wedding_day: true }); // false: weddings are off
 */
export function isWeddingDayOn(flags: Readonly<Record<string, boolean>>): boolean {
  return flags[WEDDINGS_FEATURE] === true && flags[WEDDING_DAY_FEATURE] === true;
}
