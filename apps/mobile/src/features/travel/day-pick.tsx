import { shortDayOfWeek } from "@ampm/core";
import { FilterChip, ScrollRow } from "@ampm/ui";

import type { TravelDay } from "./travel-days";

export interface DayPickProps {
  readonly days: readonly Pick<TravelDay, "date">[];
  /** The one that is shown. */
  readonly date: string;
  readonly onDay: (date: string) => void;
  readonly testID: string;
}

/**
 * Which day of a wedding's travel is shown, in chips over it (ATravel); nothing while there is only one.
 *
 *   <DayPick days={days} date={day.date} onDay={setDay} testID="travel-days" />
 */
export function DayPick({ days, date, onDay, testID }: DayPickProps) {
  if (days.length < 2) return null;
  return (
    <ScrollRow bleeds accessibilityLabel="Which day" testID={testID}>
      {days.map((each) => (
        <FilterChip
          key={each.date}
          label={shortDayOfWeek(each.date)}
          selected={each.date === date}
          onPress={() => onDay(each.date)}
          testID={`${testID}-${each.date}`}
        />
      ))}
    </ScrollRow>
  );
}
