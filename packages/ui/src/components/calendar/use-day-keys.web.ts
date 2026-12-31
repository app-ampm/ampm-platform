import { useEffect, useId, useState } from "react";
import type { KeyDownEvent } from "react-native";

import { addDays, monthOf } from "@ampm/core";

import type { DayKeys, DayKeysOptions } from "./use-day-keys.types";

export type { DayKeyProps, DayKeys, DayKeysOptions } from "./use-day-keys.types";

/** How many days each key goes. */
const STEPS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: 7,
  ArrowUp: -7,
};

/** The day a key leads to; undefined for a key that is not the calendar's. */
function dayAt(key: string, from: string, days: readonly string[]): string | undefined {
  if (key === "Home") return days[0];
  if (key === "End") return days.at(-1);
  const step = STEPS[key];
  return step === undefined ? undefined : addDays(from, step);
}

/**
 * The web's half of `useDayKeys` (use-day-keys.ts), much as the ARIA practices have it for a calendar: the Tab key stops at one
 * day, left and right go a day, up and down a week, into the month beside it where that is where they lead, and Home and
 * End go to the first and last that can be chosen. Enter or Space chooses.
 */
export function useDayKeys({ days, stop, isOutside, onMonth }: DayKeysOptions): DayKeys {
  const id = useId();
  // A new one for every key, so the same day can be gone to again.
  const [reached, setReached] = useState<{ readonly day: string }>();
  const idOf = (day: string): string => `${id}-${day}`;
  // A day of the month beside this one is drawn first, and then takes the focus.
  useEffect(() => {
    if (reached) document.getElementById(`${id}-${reached.day}`)?.focus();
  }, [id, reached]);
  const onKeyDown = (event: KeyDownEvent) => {
    const from = days.find((day) => idOf(day) === document.activeElement?.id);
    const next = from && dayAt(event.nativeEvent.key, from, days);
    if (!next) return;
    // The page would scroll under the calendar.
    event.preventDefault();
    if (isOutside(next)) return;
    setReached({ day: next });
    onMonth(monthOf(next));
  };
  const stopsAt = [reached?.day, stop].find((day) => day && days.includes(day)) ?? days[0];
  return {
    group: { onKeyDown },
    of: (day) => ({ id: idOf(day), tabIndex: day === stopsAt ? 0 : -1 }),
  };
}
