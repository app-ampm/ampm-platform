import type { CalendarEntry } from "@ampm/core";
import { Sheet } from "@ampm/ui";

import { dayTitle } from "./calendar.format";
import { DayEntries } from "./day-entries";

export interface DaySheetProps {
  /** The day pressed; null while none is. */
  readonly day: string | null;
  readonly today: string;
  readonly entriesOn: (day: string) => readonly CalendarEntry[];
  readonly onClose: () => void;
}

/**
 * Everything on a day of the month, at a desk, where its card has room for a few: each opens where it is looked after.
 *
 *   <DaySheet day={openDay} today={today} entriesOn={entriesOn} onClose={() => setOpenDay(null)} />
 */
export function DaySheet({ day, today, entriesOn, onClose }: DaySheetProps) {
  return (
    <Sheet
      open={day !== null}
      onClose={onClose}
      title={day === null ? "" : dayTitle(day, today)}
      testID="calendar-day"
    >
      {day === null ? null : <DayEntries entries={entriesOn(day)} today={today} onOpen={onClose} />}
    </Sheet>
  );
}
