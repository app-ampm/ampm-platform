import { useState } from "react";

import type { CalendarEntry } from "@ampm/core";
import { EmptyState, QueryErrorState, Section, Skeleton, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { dayTitle } from "./calendar.format";
import { isWithin } from "./calendar-period";
import { DayEntries } from "./day-entries";
import { DaySheet } from "./day-sheet";
import { MonthGrid } from "./month-grid";
import { MonthPicker } from "./month-picker";
import type { CalendarState } from "./use-calendar";
import { WeekColumns } from "./week-columns";
import { WeekList } from "./week-list";

const SIGN_IN = { title: "Sign in to view the calendar" } as const;

interface ShownProps {
  readonly state: CalendarState;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
}

/** The list of one day on the page itself: the one chosen on a phone, today's at a desk. */
function DayPanel({ day, state: { today }, entriesOn }: ShownProps & { readonly day: string }) {
  return (
    <Section title={dayTitle(day, today)} testID="calendar-day-panel">
      <DayEntries entries={entriesOn(day)} today={today} />
    </Section>
  );
}

/** The month at a desk, with today's list under it while today is in it. */
function DeskMonth({ state, entriesOn }: ShownProps) {
  const { period, today } = state;
  const [openDay, setOpenDay] = useState<string | null>(null);
  return (
    <Stack gap={12}>
      <MonthGrid period={period} today={today} entriesOn={entriesOn} onOpen={setOpenDay} />
      {isWithin(today, period) ? (
        <DayPanel day={today} state={state} entriesOn={entriesOn} />
      ) : null}
      <DaySheet
        day={openDay}
        today={today}
        entriesOn={entriesOn}
        onClose={() => setOpenDay(null)}
      />
    </Stack>
  );
}

function PhoneMonth({ state, entriesOn }: ShownProps) {
  const { period, today, day, onDay } = state;
  return (
    <Stack gap={8}>
      <MonthPicker {...{ period, today, day, entriesOn, onDay }} />
      <DayPanel day={day} state={state} entriesOn={entriesOn} />
    </Stack>
  );
}

function Week({ state, entriesOn, isDesk }: ShownProps & { readonly isDesk: boolean }) {
  const { period, today, entries = [] } = state;
  if (isDesk) return <WeekColumns period={period} today={today} entriesOn={entriesOn} />;
  if (entries.length === 0) {
    return (
      <EmptyState
        icon="calendar-days"
        title="Nothing on these days"
        description="Functions, hotel visits and what is due show here on their day."
        testID="calendar-none"
      />
    );
  }
  return <WeekList period={period} today={today} entriesOn={entriesOn} />;
}

/** The entries of each day, in their order. */
function byDay(entries: readonly CalendarEntry[]): (day: string) => readonly CalendarEntry[] {
  const days = new Map<string, CalendarEntry[]>();
  for (const entry of entries) days.set(entry.day, [...(days.get(entry.day) ?? []), entry]);
  return (day) => days.get(day) ?? [];
}

/**
 * The days of the calendar: the month or the week, each laid out for a desk or a phone, and its loading and error
 * states.
 *
 *   <CalendarBody state={useCalendar()} />
 */
export function CalendarBody({ state }: { readonly state: CalendarState }) {
  const { isDesktop } = useWindowClass();
  const goToSignIn = useGoToSignIn();
  const { calendar, entries, period } = state;
  if (calendar.isError && !calendar.data) {
    return (
      <QueryErrorState
        error={calendar.error}
        onRetry={() => void calendar.refetch()}
        onSignIn={goToSignIn}
        signIn={SIGN_IN}
      />
    );
  }
  if (!entries) return <Skeleton className="h-96 w-full rounded-md" testID="calendar-loading" />;
  const shown = { state, entriesOn: byDay(entries) };
  const Month = isDesktop ? DeskMonth : PhoneMonth;
  return (
    <Stack gap={5}>
      {period.view === "week" ? <Week {...shown} isDesk={isDesktop} /> : <Month {...shown} />}
      <Text className="text-md">
        Ivory is a function. Nothing is added here: each thing opens where it’s looked after.
      </Text>
    </Stack>
  );
}
