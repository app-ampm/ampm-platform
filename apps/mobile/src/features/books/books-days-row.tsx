import type { BooksQuery } from "@ampm/core";
import { DateInput, Grid, Stack } from "@ampm/ui";

import { ChoiceSwitch } from "@/features/reports/choice-switch";

import { BOOKS_SPANS, daysFaults, type BooksSpan } from "./books-days";

export interface BooksDaysRowProps {
  readonly span: BooksSpan;
  readonly onSpan: (span: BooksSpan) => void;
  /** The days as they stand; as they are typed, for days of their own. */
  readonly days: BooksQuery;
  readonly onDays: (days: BooksQuery) => void;
}

/**
 * Which days the books are taken for: a month, a financial year, or any two days.
 *
 *   <BooksDaysRow span={span} onSpan={setSpan} days={days} onDays={setOwn} />
 */
export function BooksDaysRow({ span, onSpan, days, onDays }: BooksDaysRowProps) {
  const faults = daysFaults(days);
  return (
    <Stack gap={4}>
      <ChoiceSwitch
        label="Which days"
        choices={BOOKS_SPANS}
        value={span}
        onChange={onSpan}
        testID="books-span"
      />
      {span === "other" ? (
        <Grid columns={{ base: 1, md: 2, lg: 3 }}>
          <DateInput
            label="First day"
            value={days.from}
            onChange={(from) => onDays({ ...days, from })}
            errorText={faults.from}
            testID="books-from"
          />
          <DateInput
            label="Last day"
            value={days.to}
            onChange={(to) => onDays({ ...days, to })}
            earliest={days.from}
            opensAt={days.to}
            errorText={faults.to}
            testID="books-to"
          />
        </Grid>
      ) : null}
    </Stack>
  );
}
