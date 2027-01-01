import { cn, fieldLabelStyles, fieldStyles, fieldTextStyles, textStyles } from "@ampm/ui/styles";
import { DayInput, FieldMessage, SiteIcon, fieldAria, useFieldFrame } from "@ampm/web-forms";

import { DAY_HINT } from "@/components/form/day-hint";

/** One end of the range: its own input, spoken name and error. */
export interface DateBound {
  readonly id: string;
  /** What screen readers call this input inside the group ("From"). */
  readonly label: string;
  readonly value: string;
  readonly onChange: (event: { target: { value: string } }) => void;
  readonly error?: string | undefined;
}

export interface DateRangeFieldProps {
  readonly legend: string;
  /** A quiet word after the legend ("Rough dates, if you know"). */
  readonly optionalText?: string | undefined;
  readonly from: DateBound;
  readonly to: DateBound;
  /** The first day the browser's calendar offers ("2026-12-21"); every day while it is not given. */
  readonly min?: string | undefined;
  /** Placement in the form's grid. */
  readonly className?: string | undefined;
}

function BoundInput({
  bound,
  min,
}: {
  readonly bound: DateBound;
  readonly min: string | undefined;
}) {
  const look = useFieldFrame();
  return (
    <DayInput
      id={bound.id}
      {...fieldAria(bound.id, { error: bound.error })}
      type="date"
      hint={DAY_HINT}
      min={min}
      aria-label={bound.label}
      value={bound.value}
      onChange={bound.onChange}
      className={cn(fieldTextStyles({ look }), "min-w-0 tabular-nums")}
    />
  );
}

/**
 * Rough dates in one field: the start and the end with an arrow between them, under one legend. A
 * range error (the end before the start) shows once under the field, tied to its input.
 */
export function DateRangeField({
  legend,
  optionalText,
  from,
  to,
  min,
  className,
}: DateRangeFieldProps) {
  const look = useFieldFrame();
  const failing = to.error ? to : from.error ? from : undefined;
  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2", className)}>
      <legend className={cn(fieldLabelStyles, "mb-2")}>
        {legend}
        {optionalText ? (
          <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
            {`, ${optionalText}`}
          </span>
        ) : null}
      </legend>
      <div className={cn(fieldStyles({ look, state: failing ? "error" : "default" }), "gap-2")}>
        <BoundInput bound={from} min={min} />
        <SiteIcon name="arrow-right" className="size-4.5 text-field-muted" />
        <BoundInput bound={to} min={from.value || min} />
      </div>
      {failing ? <FieldMessage id={failing.id} error={failing.error} /> : null}
    </fieldset>
  );
}
