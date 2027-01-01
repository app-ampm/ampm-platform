import { Pressable, View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { cn, focusRingStyles, Row, Text } from "@ampm/ui";

import { daySpoken } from "./calendar.format";
import { isWithin, type CalendarPeriod } from "./calendar-period";
import { EntryChip } from "./entry-chip";
import { WeekdayNames } from "./weekday-names";

/** As many as a day shows, before "2 more". */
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
function OutsideDay({ day, isFirst }: { readonly day: string; readonly isFirst: boolean }) {
  return (
    <View
      className={cn("min-w-0 flex-1 p-2", isFirst || "border-l border-subtle")}
      accessibilityElementsHidden
      aria-hidden
    >
      <Text variant="heading" accessibilityRole="none" tone="muted" className="text-2xl">
        {numberOf(day)}
      </Text>
    </View>
  );
}

function CellNumber({ day, isToday }: { readonly day: string; readonly isToday: boolean }) {
  return (
    <Row gap={2}>
      <Text
        variant="heading"
        accessibilityRole="none"
        tone={isToday ? "accent" : "primary"}
        className="text-2xl tabular-nums"
      >
        {numberOf(day)}
      </Text>
      {isToday ? (
        <Text tone="accent" className="text-xs">
          Today
        </Text>
      ) : null}
    </Row>
  );
}

interface DayCellProps extends Pick<MonthGridProps, "today" | "onOpen"> {
  readonly day: string;
  readonly entries: readonly CalendarEntry[];
  /** Monday's has no rule before it. */
  readonly isFirst: boolean;
}

/** A day of the month between its rules, its number gold when it is today; pressed, it lists all that is on. */
function DayCell({ day, entries, today, isFirst, onOpen }: DayCellProps) {
  const isToday = day === today;
  const className = cn("min-h-28 min-w-0 flex-1 gap-1.5 p-2", isFirst || "border-l border-subtle");
  const more = entries.length - SHOWN;
  const inside = (
    <>
      <CellNumber day={day} isToday={isToday} />
      {entries.slice(0, SHOWN).map((entry) => (
        <EntryChip key={`${entry.kind} ${entry.id}`} entry={entry} today={today} />
      ))}
      {more > 0 ? <Text tone="muted" className="text-xs">{`${more} more`}</Text> : null}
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
      className={cn(
        className,
        "active:opacity-80 web:cursor-pointer web:hover:bg-surface-elevated",
        focusRingStyles,
      )}
      testID={`day-${day}`}
    >
      {inside}
    </Pressable>
  );
}

/**
 * A month at a desk: each day with what is on between its rules, from Monday, as the week has them. A day opens its list.
 *
 *   <MonthGrid period={period} today={today} entriesOn={entriesOn} onOpen={setOpenDay} />
 */
export function MonthGrid({ period, today, entriesOn, onOpen }: MonthGridProps) {
  return (
    <View className="border-b border-subtle" testID="calendar-month">
      <WeekdayNames />
      {period.weeks.map((week) => (
        <View key={week[0]} className="flex-row border-t border-subtle">
          {week.map((day, index) =>
            isWithin(day, period) ? (
              <DayCell
                key={day}
                entries={entriesOn(day)}
                isFirst={index === 0}
                {...{ day, today, onOpen }}
              />
            ) : (
              <OutsideDay key={day} day={day} isFirst={index === 0} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}
