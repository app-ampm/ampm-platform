import { View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { entryHref } from "./calendar.format";
import type { CalendarPeriod } from "./calendar-period";
import { DayNumber } from "./day-number";
import { EntryChip } from "./entry-chip";

export interface WeekListProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
}

/**
 * A week on a phone (AmCalendar): its seven days one under the other, each with what is on it beside its number.
 *
 *   <WeekList period={period} today={today} entriesOn={entriesOn} />
 */
export function WeekList({ period, today, entriesOn }: WeekListProps) {
  const link = usePageLink();
  return (
    <View className="border-b border-subtle" testID="calendar-week">
      {period.weeks.flat().map((day) => {
        const entries = entriesOn(day);
        return (
          <View
            key={day}
            className="flex-row gap-4 border-t border-subtle py-3.5"
            testID={`day-${day}`}
          >
            <DayNumber day={day} today={today} className="w-18" />
            <View className="min-w-0 flex-1 gap-2">
              {entries.length === 0 ? (
                <Text tone="muted" className="text-md">
                  Nothing planned
                </Text>
              ) : null}
              {entries.map((entry) => (
                <EntryChip
                  key={`${entry.kind} ${entry.id}`}
                  entry={entry}
                  today={today}
                  link={link(entryHref(entry))}
                  isLarge
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}
