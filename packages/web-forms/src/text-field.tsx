import type { InputHTMLAttributes } from "react";

import {
  cn,
  fieldAffixStyles,
  fieldDividerStyles,
  fieldPrefixTextStyles,
  fieldStyles,
  fieldTextStyles,
} from "@ampm/ui/styles";

import { DayInput, isDayInputType } from "./day-input";
import { fieldAria } from "./field-message";
import { FieldShell } from "./field-shell";
import { useFieldFrame } from "./line-fields";
import { useIsReadOnly } from "./read-only";

type NativeInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "value" | "onChange" | "className" | "prefix" | "required" | "children"
>;

export interface TextFieldProps extends NativeInputProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (event: { target: { value: string } }) => void;
  readonly error?: string | undefined;
  readonly help?: string | undefined;
  /** Announced as required (aria-required); the form validates with its schema, not the browser. */
  readonly required?: boolean | undefined;
  readonly optionalText?: string | undefined;
  /** Fixed text before the value ("+91"), quiet, with a divider after it. */
  readonly prefixText?: string | undefined;
  /** A day, a time or a month only: what an empty box says in Safari on a phone or tablet (`DayInput`). */
  readonly hint?: string | undefined;
  /** Placement in the form's grid. */
  readonly className?: string | undefined;
}

/**
 * A field frame's state: the alert colour for an error, the dashed read-only frame (which still takes focus on the
 * web) while it cannot change, else the default.
 *
 * @example
 * fieldStyles({ state: frameStateOf(error, isReadOnly) });
 */
export function frameStateOf(
  error: string | undefined,
  isReadOnly: boolean,
): "error" | "disabled" | "default" {
  if (error) return "error";
  return isReadOnly ? "disabled" : "default";
}

/** The "+91" before a mobile number and the rule after it; the field takes the number either way. */
function FieldPrefix({ text }: { readonly text: string }) {
  return (
    <span aria-hidden className={fieldAffixStyles}>
      <span className={fieldPrefixTextStyles}>{text}</span>
      <span className={fieldDividerStyles} />
    </span>
  );
}

/** The browser's own box for a day, or a plain one to type in. */
function Box({
  type,
  hint,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { readonly hint: string | undefined }) {
  if (hint !== undefined && isDayInputType(type))
    return <DayInput type={type} hint={hint} {...input} />;
  return <input type={type} {...input} />;
}

/**
 * A labelled input (dusk.md §4, Input): a fill of its own with a line round it, a heavier line while
 * focused, the alert colour on the line and the words under it when invalid. Other input attributes (type,
 * autoComplete, inputMode, placeholder) pass through to the input.
 *
 *   <TextField id="phone" label="Mobile number" prefixText="+91" type="tel" value={phone} onChange={…} />
 */
export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  help,
  required,
  optionalText,
  prefixText,
  hint,
  className,
  ...input
}: TextFieldProps) {
  // Read-only, never disabled, so the text can still be selected and copied (ReadOnlyFields).
  const isReadOnly = useIsReadOnly();
  const look = useFieldFrame();
  return (
    <FieldShell {...{ id, label, optionalText, error, help, className }}>
      <div className={fieldStyles({ look, state: frameStateOf(error, isReadOnly) })}>
        {prefixText ? <FieldPrefix text={prefixText} /> : null}
        <Box
          hint={hint}
          id={id}
          {...fieldAria(id, { error, help, required })}
          value={value}
          onChange={onChange}
          readOnly={isReadOnly || undefined}
          className={cn(fieldTextStyles({ look }), "min-w-0 tabular-nums")}
          {...input}
        />
      </div>
    </FieldShell>
  );
}
