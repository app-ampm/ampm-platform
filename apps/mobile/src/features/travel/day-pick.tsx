import { shortDayOfWeek } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import type { TravelDay } from "./travel-days";

export interface DayPickProps {
  readonly days: readonly Pick<TravelDay, "date">[];
  /** The one that is shown. */
  readonly date: string;
  readonly onDay: (date: string) => void;
  readonly testID: string;
}

/**
 * Which day of a wedding's travel is shown; nothing while there is only one.
 *
 *   <DayPick days={days} date={day.date} onDay={setDay} testID="travel-days" />
 */
export function DayPick({ days, date, onDay, testID }: DayPickProps) {
  if (days.length < 2) return null;
  return (
    <SegmentedControl
      accessibilityLabel="Which day"
      options={days.map((each) => ({ value: each.date, label: shortDayOfWeek(each.date) }))}
      value={date}
      onChange={onDay}
      scrollable
      testID={testID}
    />
  );
}
