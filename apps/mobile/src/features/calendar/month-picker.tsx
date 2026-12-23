import { Pressable, View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { Card, cn, focusRingStyles, Row, Stack, Text } from "@ampm/ui";

import { daySpoken } from "./calendar.format";
import { isWithin, type CalendarPeriod } from "./calendar-period";
import { WeekdayNames } from "./weekday-names";

const MOST_DOTS = 3;

interface PickerDayProps {
  readonly day: string;
  readonly entries: readonly CalendarEntry[];
  readonly today: string;
  readonly isChosen: boolean;
  readonly isOutside: boolean;
  readonly onDay: (day: string) => void;
}

/** A dot for each thing on, three at most: which they are is in the list under the month. */
function Dots({ count, isChosen }: { readonly count: number; readonly isChosen: boolean }) {
  return (
    <Row gap={1} justify="center" className="h-1.5">
      {Array.from({ length: Math.min(count, MOST_DOTS) }, (_, index) => (
        <View
          key={index}
          className={cn("size-1.5 rounded-full", isChosen ? "bg-highlight-ink" : "bg-brand")}
        />
      ))}
    </Row>
  );
}

/** One day: peacock once chosen, ringed in gold when it is today. */
function PickerDay({ day, entries, today, isChosen, isOutside, onDay }: PickerDayProps) {
  const number = String(Number(day.slice(8)));
  if (isOutside) {
    return (
      <View
        className="min-h-12 flex-1 items-center border-2 border-transparent pt-1.5"
        accessibilityElementsHidden
        aria-hidden
      >
        <Text variant="data" tone="disabled">
          {number}
        </Text>
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => onDay(day)}
      accessibilityRole="button"
      accessibilityLabel={daySpoken(day, entries, today)}
      accessibilityState={{ selected: isChosen }}
      aria-pressed={isChosen}
      className={cn(
        "min-h-12 flex-1 items-center justify-center gap-1 rounded border-2",
        day === today ? "border-brand" : "border-transparent",
        isChosen && "bg-highlight",
        focusRingStyles,
      )}
      testID={`day-${day}`}
    >
      <Text variant="data" tone={isChosen ? "onHighlight" : "primary"}>
        {number}
      </Text>
      <Dots count={entries.length} isChosen={isChosen} />
    </Pressable>
  );
}

export interface MonthPickerProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  /** The day whose list is under it. */
  readonly day: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
  readonly onDay: (day: string) => void;
}

/**
 * A month on a phone: a dot for each thing on, and the day whose list stands under it.
 *
 *   <MonthPicker period={period} today={today} day={day} entriesOn={entriesOn} onDay={onDay} />
 */
export function MonthPicker({ period, today, day: chosen, entriesOn, onDay }: MonthPickerProps) {
  return (
    <Card padding="sm" testID="calendar-month">
      <Stack gap={1}>
        <WeekdayNames isShort />
        {period.weeks.map((week) => (
          <Row key={week[0]} gap={1}>
            {week.map((day) => (
              <PickerDay
                key={day}
                day={day}
                entries={entriesOn(day)}
                today={today}
                isChosen={day === chosen}
                isOutside={!isWithin(day, period)}
                onDay={onDay}
              />
            ))}
          </Row>
        ))}
      </Stack>
    </Card>
  );
}
