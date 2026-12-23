import type { CalendarEntry } from "@ampm/core";
import { Card, cn, Icon, Row, Text, type CardTone, type PageLink } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { ENTRY_ICONS, entrySpoken, entryWords, isDue, whenWords } from "./calendar.format";

export interface EntryChipProps {
  readonly entry: CalendarEntry;
  readonly today: string;
  /** Opens it. Without one the chip is part of the day around it, which is what is pressed. */
  readonly link?: PageLink | undefined;
}

interface ChipLook {
  readonly tone: CardTone;
  readonly fill?: string;
  readonly ink?: string;
}

/** A function in its own colour, what is due in the pale gold of what is waited for, the rest a step up from night. */
function lookOf(entry: CalendarEntry): ChipLook {
  if (entry.kind === "function") return { tone: functionLook({ key: entry.typeKey }).tone };
  if (!isDue(entry)) return { tone: "flat" };
  return { tone: "flat", fill: "bg-waiting web:hover:bg-waiting/90", ink: "text-waiting-ink" };
}

/**
 * One thing on a day of the calendar at a desk (Admin-Calendar): a function in its colour with its name and whose
 * it is, a visit or a wedding's own day with its mark, and what is due with a clock.
 *
 *   <EntryChip entry={entry} today={today} />
 *   <EntryChip entry={entry} today={today} link={link(entryHref(entry))} />
 */
export function EntryChip({ entry, today, link }: EntryChipProps) {
  const { tone, fill, ink = "text-primary" } = lookOf(entry);
  const icon = entry.kind === "function" ? null : ENTRY_ICONS[entry.kind];
  return (
    <Card
      tone={tone}
      padding="none"
      className={cn("rounded-sm px-1.5 py-1 md:rounded-sm", link && "min-h-touch py-2", fill)}
      {...(link
        ? { ...link, accessibilityLabel: entrySpoken(entry, today), testID: `entry-${entry.id}` }
        : {})}
    >
      {link && (entry.time !== null || entry.kind === "function") ? (
        <Text variant="caption" tone="inherit" className={cn("tabular-nums lg:text-xs", ink)}>
          {whenWords(entry)}
        </Text>
      ) : null}
      <Row gap={1} align="start">
        {icon ? <Icon name={icon} size="sm" tone="inherit" className={cn("mt-0.5", ink)} /> : null}
        <Text
          variant="caption"
          tone="inherit"
          numberOfLines={link ? 4 : 2}
          className={cn("min-w-0 flex-1 lg:text-xs", ink)}
        >
          {link && entry.time !== null ? entryWords({ ...entry, time: null }) : entryWords(entry)}
        </Text>
      </Row>
    </Card>
  );
}
