import { capitalised, countWord, indiaDay, type CalendarEntry } from "@ampm/core";
import { SectionError, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { CALENDAR_HREF } from "@/features/calendar/calendar.format";
import { DayEntries } from "@/features/calendar/day-entries";

import { PanelMore } from "@/components/panel-more";
import type { HomePart } from "./use-team-home";

/** How many it names; the calendar has the rest. */
const DAYS_SHOWN = 6;

export interface DaysAheadProps {
  readonly part: HomePart<readonly CalendarEntry[]>;
  readonly now: Date;
}

/**
 * "The next 14 days": the functions, visits, payments and answers of the weddings the person opens.
 *
 *   <DaysAhead part={home.ahead} now={now} />
 */
export function DaysAhead({ part: { data, error, retry }, now }: DaysAheadProps) {
  if (error) return <SectionError title="The next 14 days" error={error} onRetry={retry} />;
  const more = data.length - DAYS_SHOWN;
  return (
    <Panel
      title="The next 14 days"
      trailing={<PanelMore label="Calendar" href={CALENDAR_HREF} testID="home-ahead-all" />}
      className="gap-1"
      testID="home-ahead"
    >
      <DayEntries entries={data.slice(0, DAYS_SHOWN)} today={indiaDay(now)} hasDays />
      {more > 0 ? (
        <Text tone="muted" className="pt-1 text-md">
          {`${capitalised(countWord(more))} more in the calendar`}
        </Text>
      ) : null}
    </Panel>
  );
}
