import { View } from "react-native";

import { shortDayOfWeek, type CalendarEntry } from "@ampm/core";
import { Card, cn, Row, Stack, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { entryHref } from "./calendar.format";
import type { CalendarPeriod } from "./calendar-period";
import { EntryChip } from "./entry-chip";

export interface WeekColumnsProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
}

interface DayColumnProps extends Pick<WeekColumnsProps, "today"> {
  readonly day: string;
  readonly entries: readonly CalendarEntry[];
}

/** "Fri 6": the month is in the page's title. */
const nameOf = (day: string): string => shortDayOfWeek(day).replace(/ \w+$/, "");

function DayColumn({ day, entries, today }: DayColumnProps) {
  const link = usePageLink();
  const isToday = day === today;
  return (
    <Stack gap={2} className="min-w-0 flex-1" testID={`day-${day}`}>
      <Text
        variant="data"
        tone={isToday ? "accent" : "muted"}
        accessibilityRole="header"
        className="px-2"
      >
        {isToday ? `${nameOf(day)}, today` : nameOf(day)}
      </Text>
      <Card
        padding="none"
        className={cn(
          "min-h-96 flex-1 gap-1.5 rounded border-2 p-1.5 md:rounded",
          isToday ? "border-accent" : "border-transparent",
        )}
      >
        {entries.map((entry) => (
          <EntryChip
            key={`${entry.kind} ${entry.id}`}
            entry={entry}
            today={today}
            link={link(entryHref(entry))}
          />
        ))}
      </Card>
    </Stack>
  );
}

/**
 * A week at a desk: a column for each day, from Monday, with everything on it. Each thing opens where it is
 * looked after.
 *
 *   <WeekColumns period={period} today={today} entriesOn={entriesOn} />
 */
export function WeekColumns({ period, today, entriesOn }: WeekColumnsProps) {
  return (
    <View testID="calendar-week">
      <Row gap={2} align="stretch">
        {period.weeks.flat().map((day) => (
          <DayColumn key={day} day={day} entries={entriesOn(day)} today={today} />
        ))}
      </Row>
    </View>
  );
}
