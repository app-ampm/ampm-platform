import { View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { cn } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { entryHref } from "./calendar.format";
import type { CalendarPeriod } from "./calendar-period";
import { DayNumber } from "./day-number";
import { EntryChip } from "./entry-chip";

export interface WeekColumnsProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
}

/**
 * A week at a desk: a column for each day, from Monday, with everything on it. Each thing opens where it is
 * looked after.
 *
 *   <WeekColumns period={period} today={today} entriesOn={entriesOn} />
 */
export function WeekColumns({ period, today, entriesOn }: WeekColumnsProps) {
  const link = usePageLink();
  return (
    <View className="flex-row border-t border-subtle" testID="calendar-week">
      {period.weeks.flat().map((day, index) => (
        <View
          key={day}
          className={cn(
            "min-h-112 min-w-0 flex-1 gap-3.5 px-2 pb-4 pt-3.5",
            index > 0 && "border-l border-subtle",
          )}
          testID={`day-${day}`}
        >
          <DayNumber day={day} today={today} />
          <View className="gap-2">
            {entriesOn(day).map((entry) => (
              <EntryChip
                key={`${entry.kind} ${entry.id}`}
                entry={entry}
                today={today}
                link={link(entryHref(entry))}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
