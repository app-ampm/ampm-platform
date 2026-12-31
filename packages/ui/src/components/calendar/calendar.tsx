import { useState } from "react";
import { Pressable, View } from "react-native";

import {
  addMonths,
  dayInFull,
  indiaDay,
  isIsoDate,
  monthOf,
  monthTitle,
  monthWeeks,
  WEEKDAY_NAMES,
  type CalendarMonth,
} from "@ampm/core";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Button } from "../button";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { useDayKeys, type DayKeyProps } from "./use-day-keys";

export interface CalendarProps {
  /** The day chosen, YYYY-MM-DD; anything else is no day yet. */
  readonly value: string;
  readonly onSelect: (day: string) => void;
  /** The first day that can be chosen; days before it are shown and can't be pressed. */
  readonly earliest?: string | undefined;
  /** The last day that can be chosen. */
  readonly latest?: string | undefined;
  /** With no day chosen, the day whose month it opens at: a last night opens at the first night's. */
  readonly opensAt?: string | undefined;
  /** The moment that decides which day is today, in India. */
  readonly now?: Date | undefined;
  readonly testID?: string | undefined;
}

/** The month it opens at: the chosen day's, else the one given, else the first that can be chosen, else today's. */
function openingMonth(props: CalendarProps, today: string): CalendarMonth {
  const day = [props.value, props.opensAt, props.earliest].find((one) => one && isIsoDate(one));
  return monthOf(day ?? today);
}

interface DayProps extends DayKeyProps {
  readonly day: string;
  readonly isChosen: boolean;
  readonly isToday: boolean;
  readonly isDisabled: boolean;
  readonly onPress: () => void;
}

/** One day: its number in a round, deep peacock once chosen and ringed when it is today. */
function Day({ day, isChosen, isToday, isDisabled, onPress, ...keys }: DayProps) {
  return (
    <Pressable
      {...keys}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={isToday ? `${dayInFull(day)}, ${uiCopy.calendar.today}` : dayInFull(day)}
      accessibilityState={{ selected: isChosen, disabled: isDisabled }}
      aria-pressed={isChosen}
      className={cn("min-h-touch flex-1 items-center justify-center rounded-full", focusRingStyles)}
    >
      <View
        className={cn(
          "size-10 items-center justify-center rounded-full border-1.5 border-transparent",
          isToday && "border-field-edge",
          // A calendar is on paper already. Named here too, or NativeWind makes the round again.
          isChosen ? "on-peacock bg-surface" : "on-paper",
        )}
      >
        <Text
          weight={isChosen ? "extrabold" : "semibold"}
          tone={isDisabled ? "muted" : "primary"}
          className={cn("tabular-nums", isDisabled && "line-through")}
        >
          {String(Number(day.slice(8, 10)))}
        </Text>
      </View>
    </Pressable>
  );
}

interface MonthBarProps {
  readonly month: CalendarMonth;
  readonly onChange: (month: CalendarMonth) => void;
  readonly canGoBack: boolean;
  readonly canGoOn: boolean;
}

/** The month's name between the ways to the one before and the one after. */
function MonthBar({ month, onChange, canGoBack, canGoOn }: MonthBarProps) {
  return (
    <Row align="center" justify="between" gap={2}>
      <Button
        variant="ghost"
        size="sm"
        icon="chevron-left"
        disabled={!canGoBack}
        accessibilityLabel={uiCopy.calendar.earlier}
        onPress={() => onChange(addMonths(month, -1))}
      />
      <Text variant="heading" accessibilityRole="header" accessibilityLiveRegion="polite">
        {monthTitle(month)}
      </Text>
      <Button
        variant="ghost"
        size="sm"
        icon="chevron-right"
        disabled={!canGoOn}
        accessibilityLabel={uiCopy.calendar.later}
        onPress={() => onChange(addMonths(month, 1))}
      />
    </Row>
  );
}

/** The days' first letters over their columns; every day says its own name, so they are for the eye. */
function Weekdays() {
  return (
    <Row gap={0} aria-hidden>
      {WEEKDAY_NAMES.map((name) => (
        <Text key={name} variant="bodySmall" tone="muted" className="flex-1 text-center">
          {name.slice(0, 1)}
        </Text>
      ))}
    </Row>
  );
}

/**
 * A month of days to choose one from, with the months either side. Days outside `earliest` and `latest`
 * are struck through and can't be pressed. `DateInput` opens it beside its field; use it alone only where
 * a day is chosen and never typed. In a browser the arrows go through the days (`useDayKeys`).
 *
 *   <Calendar value={from} onSelect={setFrom} earliest={indiaDay(new Date())} />
 */
export function Calendar(props: CalendarProps) {
  const { value, onSelect, earliest, latest, testID } = props;
  const today = indiaDay(props.now ?? new Date());
  const [month, setMonth] = useState(() => openingMonth(props, today));
  const weeks = monthWeeks(month);
  const days = weeks.flat().filter((day) => day !== null);
  const isOutside = (day: string): boolean =>
    (earliest !== undefined && day < earliest) || (latest !== undefined && day > latest);
  const keys = useDayKeys({
    days: days.filter((day) => !isOutside(day)),
    stop: [value, today].find((day) => days.includes(day) && !isOutside(day)),
    isOutside,
    onMonth: setMonth,
  });
  return (
    <Stack gap={2} testID={testID}>
      <MonthBar
        month={month}
        onChange={setMonth}
        canGoBack={earliest === undefined || (days[0] ?? "") > earliest}
        canGoOn={latest === undefined || (days.at(-1) ?? "") < latest}
      />
      <Weekdays />
      <View {...keys.group}>
        {weeks.map((week, row) => (
          <Row key={`${monthTitle(month)} ${row}`} gap={0}>
            {week.map((day, column) =>
              day === null ? (
                <View key={`blank-${column}`} className="flex-1" />
              ) : (
                <Day
                  key={day}
                  {...keys.of(day)}
                  day={day}
                  isChosen={day === value}
                  isToday={day === today}
                  isDisabled={isOutside(day)}
                  onPress={() => onSelect(day)}
                />
              ),
            )}
          </Row>
        ))}
      </View>
    </Stack>
  );
}
