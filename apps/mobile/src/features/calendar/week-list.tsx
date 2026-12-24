import type { CalendarEntry } from "@ampm/core";
import { Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { dayTitle } from "./calendar.format";
import type { CalendarPeriod } from "./calendar-period";
import { DayEntries } from "./day-entries";

export interface WeekListProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
}

/**
 * A week on a phone: a card for each day with something on, one under the other, and today's whatever is on it.
 *
 *   <WeekList period={period} today={today} entriesOn={entriesOn} />
 */
export function WeekList({ period, today, entriesOn }: WeekListProps) {
  const days = period.weeks.flat().filter((day) => day === today || entriesOn(day).length > 0);
  return (
    <Stack gap={3} testID="calendar-week">
      {days.map((day) => (
        <Panel key={day} title={dayTitle(day, today)} className="gap-1" testID={`day-${day}`}>
          <DayEntries entries={entriesOn(day)} today={today} />
        </Panel>
      ))}
    </Stack>
  );
}
