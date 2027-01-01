import type { CalendarEntry } from "@ampm/core";
import { Card, cn, Text, type PageLink } from "@ampm/ui";

import { chipDetail, chipTitle, entrySpoken, entryWords, isDue } from "./calendar.format";

export interface EntryChipProps {
  readonly entry: CalendarEntry;
  readonly today: string;
  /** Opens it, with two lines of words. Without one the chip is part of the day around it, which is what is pressed. */
  readonly link?: PageLink | undefined;
  /** Where the days of a week stand one under another: the words at the page's own size. */
  readonly isLarge?: boolean | undefined;
}

interface ChipWordsProps extends Pick<EntryChipProps, "entry" | "today" | "isLarge"> {
  readonly isShort: boolean;
}

function ChipWords({ entry, today, isLarge = false, isShort }: ChipWordsProps) {
  const size = isLarge ? "text-md" : "text-xs md:text-xs";
  if (isShort) {
    return (
      <Text numberOfLines={2} tone={isDue(entry) ? "accent" : "primary"} className={size}>
        {entryWords(entry)}
      </Text>
    );
  }
  return (
    <>
      <Text weight="semibold" tone="primary" className={size}>
        {chipTitle(entry)}
      </Text>
      <Text tone={isDue(entry) && !isTask(entry) ? "accent" : "body"} className={size}>
        {chipDetail(entry, today)}
      </Text>
    </>
  );
}

const isTask = ({ kind }: CalendarEntry): boolean => kind === "task";

/**
 * One thing on a day of the calendar (ACalendar): a function on ivory, everything else on a panel, and what is due in
 * gold words.
 *
 *   <EntryChip entry={entry} today={today} />
 *   <EntryChip entry={entry} today={today} link={link(entryHref(entry))} />
 */
export function EntryChip({ entry, today, link, isLarge }: EntryChipProps) {
  return (
    <Card
      tone={entry.kind === "function" ? "ivory" : "night"}
      padding="none"
      className={cn(
        "rounded md:rounded",
        link ? "min-h-touch px-2.5 py-2" : "px-2 py-1",
        !link && entry.kind !== "function" && "bg-surface-inset",
      )}
      {...(link
        ? { ...link, accessibilityLabel: entrySpoken(entry, today), testID: `entry-${entry.id}` }
        : {})}
    >
      <ChipWords {...{ entry, today, isLarge }} isShort={!link} />
    </Card>
  );
}
