import { Pressable, View } from "react-native";

import { shortDayOfWeek, type CalendarEntry } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  Icon,
  pagePress,
  pressableRowStyles,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { dayTitle, entryDetail, entrySpoken, isLate, whenWords } from "./calendar.format";

export interface EntryRowProps {
  readonly entry: CalendarEntry;
  readonly today: string;
  /** Opens it. */
  readonly link: PageLink;
  /** In a list of several days: the day stands over the time. */
  readonly hasDay?: boolean | undefined;
}

/**
 * One thing in the list of a day, or of the days ahead (ADashboard's "Next two weeks"): when, what it is, and whose.
 *
 *   <EntryRow entry={entry} today={today} link={link(entryHref(entry))} />
 */
export function EntryRow({ entry, today, link, hasDay = false }: EntryRowProps) {
  const late = isLate(entry, today);
  const spoken = entrySpoken(entry, today);
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={hasDay ? `${dayTitle(entry.day, today)}. ${spoken}` : spoken}
      className={cn(
        "min-h-17 flex-row items-center gap-3 border-t border-subtle py-3 md:gap-6",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`entry-${entry.id}`}
    >
      <View className={hasDay ? "w-24" : "w-14 md:w-18"}>
        {hasDay ? (
          <Text weight="semibold" tone="accent" className="text-md">
            {entry.day === today ? "Today" : shortDayOfWeek(entry.day)}
          </Text>
        ) : null}
        <Text tone={late ? "alert" : "muted"} className="text-md">
          {late ? "Late" : whenWords(entry)}
        </Text>
      </View>
      <Stack gap={0} className="min-w-0 flex-1">
        <Text variant="subheading" accessibilityRole="none">
          {entry.title}
        </Text>
        <Text variant="bodySmall">{entryDetail(entry)}</Text>
      </Stack>
      <Icon name="arrow-right" size="sm" tone="accent" />
    </Pressable>
  );
}
