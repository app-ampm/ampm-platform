import type { KeyDownEvent } from "react-native";

import type { CalendarMonth } from "@ampm/core";

export interface DayKeysOptions {
  /** The month's days that can be chosen. */
  readonly days: readonly string[];
  /** The one the Tab key stops at: the chosen day, else today; the first of them where neither shows. */
  readonly stop: string | undefined;
  /** Whether a day can't be chosen. */
  readonly isOutside: (day: string) => boolean;
  /** An arrow went into another month. */
  readonly onMonth: (month: CalendarMonth) => void;
}

/** What to spread on a day. */
export interface DayKeyProps {
  readonly id?: string;
  readonly tabIndex?: 0 | -1;
}

export interface DayKeys {
  /** What to spread on the View round the days. */
  readonly group: { readonly onKeyDown?: (event: KeyDownEvent) => void };
  readonly of: (day: string) => DayKeyProps;
}
