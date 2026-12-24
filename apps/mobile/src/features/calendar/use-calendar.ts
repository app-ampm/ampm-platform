import { useState } from "react";

import { useTeamCalendar } from "@ampm/api-client";
import { indiaDay, type CalendarEntry } from "@ampm/core";

import { CALENDAR_SHOWS, isShown, type CalendarShow } from "./calendar.format";
import {
  isWithin,
  periodOf,
  stepFrom,
  type CalendarPeriod,
  type CalendarView,
} from "./calendar-period";

/** A wedding to narrow to, by its name. */
export interface CalendarWedding {
  readonly id: string;
  readonly name: string;
}

export interface CalendarState {
  readonly today: string;
  readonly period: CalendarPeriod;
  /** The day the lists open on: the one chosen, else today, else the first with something on. */
  readonly day: string;
  readonly show: CalendarShow;
  /** The one wedding shown, or null for every one. */
  readonly weddingId: string | null;
  /** What is on in the period, of what is shown; undefined until it has come. */
  readonly entries: readonly CalendarEntry[] | undefined;
  readonly counts: Readonly<Record<CalendarShow, number>> | undefined;
  /** Those with something on in the period, and the one shown. */
  readonly weddings: readonly CalendarWedding[];
  readonly calendar: ReturnType<typeof useTeamCalendar>;
  readonly onView: (view: CalendarView) => void;
  readonly onStep: (by: 1 | -1) => void;
  readonly onToday: () => void;
  readonly onDay: (day: string) => void;
  readonly onShow: (show: CalendarShow) => void;
  /** Shows one wedding alone; the one shown, pressed again, shows them all. */
  readonly onWedding: (wedding: CalendarWedding) => void;
}

function countsOf(entries: readonly CalendarEntry[]): Readonly<Record<CalendarShow, number>> {
  const count = (show: CalendarShow) => entries.filter((entry) => isShown(entry, show)).length;
  const [everything = 0, weddings = 0, visits = 0, due = 0, mine = 0] = CALENDAR_SHOWS.map(
    ({ show }) => count(show),
  );
  return { everything, weddings, visits, due, mine };
}

/** The weddings of these entries by name, so that each keeps its place, and the one shown though it has none. */
function weddingsOf(
  entries: readonly CalendarEntry[],
  only: CalendarWedding | null,
): readonly CalendarWedding[] {
  const found = new Map<string, CalendarWedding>();
  for (const { wedding } of entries) if (wedding) found.set(wedding.id, wedding);
  if (only) found.set(only.id, only);
  return [...found.values()].sort((one, other) => one.name.localeCompare(other.name));
}

/** What is on in a period, narrowed to one wedding and to one kind. */
function useShown(period: CalendarPeriod, only: CalendarWedding | null, show: CalendarShow) {
  const calendar = useTeamCalendar(period);
  // The period before is still shown while this one loads: none of its days are counted as this one's.
  const all = calendar.isPlaceholderData ? undefined : calendar.data?.entries;
  const ofWedding = all?.filter(({ wedding }) => only === null || wedding?.id === only.id);
  return {
    calendar,
    entries: ofWedding?.filter((entry) => isShown(entry, show)),
    counts: ofWedding && countsOf(ofWedding),
    weddings: weddingsOf(all ?? [], only),
  };
}

/**
 * The state of the team's calendar: the days on it, what of them is shown, and the ways to change both.
 *
 *   const state = useCalendar();
 */
export function useCalendar(): CalendarState {
  const today = indiaDay(new Date());
  const [view, setView] = useState<CalendarView>("month");
  const [at, setAt] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [show, onShow] = useState<CalendarShow>("everything");
  const [only, setOnly] = useState<CalendarWedding | null>(null);
  const period = periodOf(view, at ?? today);
  const shown = useShown(period, only, show);
  const goTo = (day: string | null): void => {
    setAt(day);
    setChosen(null);
  };
  const opensOn = isWithin(today, period) ? today : (shown.entries?.[0]?.day ?? period.from);
  const day = chosen ?? opensOn;
  return {
    today,
    period,
    day,
    show,
    weddingId: only?.id ?? null,
    ...shown,
    // A week opens on the day chosen in its month, and a month on that of its week.
    onView: (next) => {
      setView(next);
      setAt(day);
    },
    onStep: (by) => goTo(stepFrom(period, by)),
    onToday: () => goTo(null),
    onDay: setChosen,
    onShow,
    onWedding: (wedding) => setOnly(wedding.id === only?.id ? null : wedding),
  };
}
