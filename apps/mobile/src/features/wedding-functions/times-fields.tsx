import type { RefCallback } from "react";

import { Grid, TimeInput } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";

const TWO = { base: 2, md: 2, lg: 2 } as const;

type TimeField = "startTime" | "endTime";
type Times = Readonly<Record<TimeField, string>>;

export interface TimesFieldsProps {
  readonly times: Times;
  readonly onChange: (next: Partial<Times>) => void;
  readonly errors: Partial<Readonly<Record<TimeField, string | undefined>>>;
  /** The refs a blocked save moves to. */
  readonly fieldRef: (key: TimeField) => RefCallback<FieldNode>;
  readonly isStartRequired?: boolean | undefined;
  /** "<testID>-starts" and "<testID>-ends". */
  readonly testID: string;
}

/**
 * When something starts and ends, side by side: a function, or one line of its programme.
 *
 *   <TimesFields times={draft} onChange={patch} errors={errors} fieldRef={fieldRef} testID="line" />
 */
export function TimesFields(props: TimesFieldsProps) {
  const { times, onChange, errors, fieldRef, isStartRequired = false, testID } = props;
  return (
    <Grid columns={TWO} gap={4}>
      <TimeInput
        label="Starts"
        required={isStartRequired}
        value={times.startTime}
        onChange={(startTime) => onChange({ startTime })}
        errorText={errors.startTime}
        ref={fieldRef("startTime")}
        testID={`${testID}-starts`}
      />
      <TimeInput
        label="Ends"
        value={times.endTime}
        onChange={(endTime) => onChange({ endTime })}
        helpText="May be after midnight"
        errorText={errors.endTime}
        ref={fieldRef("endTime")}
        testID={`${testID}-ends`}
      />
    </Grid>
  );
}
