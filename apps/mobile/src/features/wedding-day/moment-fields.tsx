import type { RefCallback } from "react";

import { DateInput, Grid, TimeInput } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";

/** One under the other on a phone: half of it is too narrow for a whole date. */
const TWO = { base: 1, md: 2, lg: 2 } as const;

type MomentField = "day" | "time";
/** A moment as it is typed: the day, and the clock in India. */
export type MomentDraft = Readonly<Record<MomentField, string>>;

export interface MomentFieldsProps {
  /** Over the day: "Until", "Ready by". */
  readonly label: string;
  readonly moment: MomentDraft;
  readonly onChange: (next: Partial<MomentDraft>) => void;
  readonly errors: Partial<Readonly<Record<MomentField, string | undefined>>>;
  /** The refs a blocked save moves to. */
  readonly fieldRef: (key: MomentField) => RefCallback<FieldNode>;
  readonly isRequired?: boolean | undefined;
  /** "<testID>-day" and "<testID>-time". */
  readonly testID: string;
}

/**
 * A moment of the wedding, its day beside its time.
 *
 *   <MomentFields label="Until" moment={draft} onChange={patch} errors={errors} fieldRef={fieldRef} testID="exception" />
 */
export function MomentFields(props: MomentFieldsProps) {
  const { label, moment, onChange, errors, fieldRef, isRequired = false, testID } = props;
  return (
    <Grid columns={TWO} gap={3}>
      <DateInput
        label={label}
        required={isRequired}
        value={moment.day}
        onChange={(day) => onChange({ day })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID={`${testID}-day`}
      />
      <TimeInput
        label="Time"
        required={isRequired}
        value={moment.time}
        onChange={(time) => onChange({ time })}
        errorText={errors.time}
        ref={fieldRef("time")}
        testID={`${testID}-time`}
      />
    </Grid>
  );
}
