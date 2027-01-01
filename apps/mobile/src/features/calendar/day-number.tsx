import { shortDayOfWeek } from "@ampm/core";
import { cn, Text } from "@ampm/ui";
import { View } from "react-native";

export interface DayNumberProps {
  readonly day: string;
  readonly today: string;
  readonly className?: string | undefined;
}

/**
 * A day of a week over what is on it (ACalendar): "Tue, today" and its number.
 *
 *   <DayNumber day="2026-12-29" today={today} />
 */
export function DayNumber({ day, today, className }: DayNumberProps) {
  const isToday = day === today;
  const name = shortDayOfWeek(day).slice(0, 3);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={isToday ? `${shortDayOfWeek(day)}, today` : shortDayOfWeek(day)}
      className={className}
    >
      <Text tone={isToday ? "accent" : "muted"} className="text-xs">
        {isToday ? `${name}, today` : name}
      </Text>
      <Text variant="heading" accessibilityRole="none" className={cn("tabular-nums lg:text-4xl")}>
        {String(Number(day.slice(8)))}
      </Text>
    </View>
  );
}
