import { Pressable, View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { cn, focusRingStyles, groundScope, Row, Stack, Text, useGround } from "@ampm/ui";

import { daySpoken } from "./calendar.format";
import { isWithin, type CalendarPeriod } from "./calendar-period";
import { EntryChip } from "./entry-chip";
import { WeekdayNames } from "./weekday-names";

/** As many as a day's card shows, before "2 more". */
const SHOWN = 3;

export interface MonthGridProps {
  readonly period: CalendarPeriod;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
  /** Opens the list of a day with something on. */
  readonly onOpen: (day: string) => void;
}

const numberOf = (day: string): string => String(Number(day.slice(8)));

/** A day of the month beside this one: its number, so that each week is whole. */
function OutsideDay({ day }: { readonly day: string }) {
  return (
    <View
      className="flex-1 border-2 border-transparent p-1.5"
      accessibilityElementsHidden
      aria-hidden
    >
      <Text variant="data" tone="muted">
        {numberOf(day)}
      </Text>
    </View>
  );
}

interface DayCellProps extends Pick<MonthGridProps, "today" | "onOpen"> {
  readonly day: string;
  readonly entries: readonly CalendarEntry[];
}

const CELL = "min-h-28 flex-1 gap-1.5 rounded border-2 bg-surface-elevated p-1.5";

/** A day of the month on its card, ringed when it is today; pressed, it lists all that is on. */
function DayCell({ day, entries, today, onOpen }: DayCellProps) {
  const isToday = day === today;
  const scope = groundScope[useGround()];
  const className = cn(scope, CELL, isToday ? "border-accent" : "border-transparent");
  const more = entries.length - SHOWN;
  const inside = (
    <>
      <Text variant="data" tone={isToday ? "accent" : "primary"}>
        {isToday ? `${numberOf(day)}, today` : numberOf(day)}
      </Text>
      {entries.slice(0, SHOWN).map((entry) => (
        <EntryChip key={`${entry.kind} ${entry.id}`} entry={entry} today={today} />
      ))}
      {more > 0 ? (
        <Text variant="caption" tone="muted" className="lg:text-xs">{`${more} more`}</Text>
      ) : null}
    </>
  );
  const label = daySpoken(day, entries, today);
  if (entries.length === 0) {
    return (
      <View className={className} accessible accessibilityLabel={label}>
        {inside}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => onOpen(day)}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(className, "web:cursor-pointer web:hover:bg-surface-inset/80", focusRingStyles)}
      testID={`day-${day}`}
    >
      {inside}
    </Pressable>
  );
}

/**
 * A month at a desk (Admin-Calendar): a card for each day with what is on, from Monday. A day opens its list.
 *
 *   <MonthGrid period={period} today={today} entriesOn={entriesOn} onOpen={setOpenDay} />
 */
export function MonthGrid({ period, today, entriesOn, onOpen }: MonthGridProps) {
  return (
    <Stack gap={2} testID="calendar-month">
      <WeekdayNames />
      {period.weeks.map((week) => (
        <Row key={week[0]} gap={2} align="stretch">
          {week.map((day) =>
            isWithin(day, period) ? (
              <DayCell key={day} day={day} entries={entriesOn(day)} today={today} onOpen={onOpen} />
            ) : (
              <OutsideDay key={day} day={day} />
            ),
          )}
        </Row>
      ))}
    </Stack>
  );
}
