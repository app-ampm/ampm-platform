import { Pressable, View } from "react-native";

import { shortDayOfWeek, type CalendarEntry } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  FunctionMark,
  pagePress,
  pressableRowStyles,
  Row,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { dayTitle, entryDetail, entrySpoken, isLate, whenWords } from "./calendar.format";

export interface EntryRowProps {
  readonly entry: CalendarEntry;
  readonly today: string;
  /** Opens it. */
  readonly link: PageLink;
  readonly isFirst: boolean;
  /** In a list of several days: the day stands over the time. */
  readonly hasDay?: boolean | undefined;
}

/**
 * One thing in the list of a day (Admin-Calendar's paper card): when, what it is, and whose.
 *
 *   <EntryRow entry={entry} today={today} link={link(entryHref(entry))} isFirst={index === 0} />
 */
export function EntryRow({ entry, today, link, isFirst, hasDay = false }: EntryRowProps) {
  const late = isLate(entry, today);
  const spoken = entrySpoken(entry, today);
  return (
    <Pressable
      {...pagePress(link)}
      accessibilityLabel={hasDay ? `${dayTitle(entry.day, today)}. ${spoken}` : spoken}
      className={cn(
        "min-h-touch flex-row items-start gap-3 border-t border-subtle py-3 md:gap-5",
        isFirst && "border-t-0",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`entry-${entry.id}`}
    >
      <View className={hasDay ? "w-24" : "w-14 md:w-18"}>
        {hasDay ? (
          <Text variant="data">{entry.day === today ? "Today" : shortDayOfWeek(entry.day)}</Text>
        ) : null}
        <Text variant="data" tone={late ? "alert" : "muted"}>
          {late ? "Late" : whenWords(entry)}
        </Text>
      </View>
      <Stack gap={0} className="min-w-0 flex-1">
        <Row gap={2} align="center">
          {entry.kind === "function" ? (
            <FunctionMark of={functionLook({ key: entry.typeKey }).colour} size="sm" />
          ) : null}
          <Text variant="subheading" accessibilityRole="none" className="min-w-0 flex-1">
            {entry.title}
          </Text>
        </Row>
        <Text variant="bodySmall" tone="muted">
          {entryDetail(entry)}
        </Text>
      </Stack>
    </Pressable>
  );
}
