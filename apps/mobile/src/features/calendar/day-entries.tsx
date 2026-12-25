import { View } from "react-native";

import type { CalendarEntry } from "@ampm/core";
import { Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { entryHref } from "./calendar.format";
import { EntryRow } from "./entry-row";

export interface DayEntriesProps {
  readonly entries: readonly CalendarEntry[];
  readonly today: string;
  /** Whether they are of several days, each said beside its row. */
  readonly hasDays?: boolean | undefined;
  /** Before one opens: a sheet over the page closes. */
  readonly onOpen?: (() => void) | undefined;
}

/**
 * What is on on one day, or over a few, as rows that open; words when nothing is.
 *
 *   <Panel title={dayTitle(day, today)}><DayEntries entries={entries} today={today} /></Panel>
 */
export function DayEntries({ entries, today, hasDays, onOpen }: DayEntriesProps) {
  const link = usePageLink();
  if (entries.length === 0) return <Text tone="muted">Nothing is on.</Text>;
  return (
    <View>
      {entries.map((entry, index) => {
        const { href, onPress } = link(entryHref(entry));
        const open = (): void => {
          onOpen?.();
          onPress();
        };
        return (
          <EntryRow
            key={`${entry.kind} ${entry.id} ${entry.day}`}
            entry={entry}
            today={today}
            link={{ href, onPress: open }}
            isFirst={index === 0}
            hasDay={hasDays}
          />
        );
      })}
    </View>
  );
}
