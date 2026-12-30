import type { DayKeyProps, DayKeys, DayKeysOptions } from "./use-day-keys.types";

export type { DayKeyProps, DayKeys, DayKeysOptions } from "./use-day-keys.types";

const NONE: DayKeyProps = {};
const NO_KEYS: DayKeys = { group: {}, of: () => NONE };

/**
 * The keyboard's way through a month's days. Native: nothing to add. A browser gets one stop of the Tab key and the
 * arrows (use-day-keys.web.ts).
 */
export function useDayKeys(_options: DayKeysOptions): DayKeys {
  return NO_KEYS;
}
