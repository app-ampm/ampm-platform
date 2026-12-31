import {
  checkboxBoxStyles,
  checkboxRowStyles,
  checkboxTextStyles,
  cn,
  textStyles,
} from "@ampm/ui/styles";

import { FieldMessage, fieldAria } from "./field-message";
import { hiddenNativeInputStyles, peerFocusRingStyles } from "./peer-focus.styles";
import { useIsReadOnly } from "./read-only";
import { SiteIcon } from "./site-icon";

export interface CheckboxFieldProps {
  readonly id: string;
  readonly label: string;
  /** A quieter line under the label: what ticking it leads to. */
  readonly detail?: string | undefined;
  readonly checked: boolean;
  readonly onChange: (event: { target: { checked: boolean } }) => void;
  /** Shown under the row, with the box's line in the alert colour; marks the checkbox invalid. */
  readonly error?: string | undefined;
  /** Announced as required (aria-required): a tick the form cannot go on without. */
  readonly required?: boolean | undefined;
}

/** The box drawn after the hidden native checkbox, for sight only. */
function CheckboxBox({
  checked,
  isInvalid,
}: {
  readonly checked: boolean;
  readonly isInvalid: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        checkboxBoxStyles({ checked, invalid: isInvalid }),
        peerFocusRingStyles,
        "shrink-0",
      )}
    >
      {checked ? <SiteIcon name="check" className="size-4 text-brand-ink" /> : null}
    </span>
  );
}

/**
 * The kit's checkbox on a native one: the whole row is the 44px target, the 26 box is deep peacock with a
 * pearl tick when ticked and a line when not (the alert colour when it has an error), and keyboard focus
 * rings the box. The native checkbox stays for keyboards and screen readers, and carries the error's
 * description.
 *
 *   <CheckboxField id="notice" label="I have read the privacy notice" checked={ticked}
 *     onChange={(event) => setTicked(event.target.checked)} required error={errors.notice} />
 */
export function CheckboxField({
  id,
  label,
  detail,
  checked,
  onChange,
  error,
  required,
}: CheckboxFieldProps) {
  const isReadOnly = useIsReadOnly();
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className={cn(checkboxRowStyles(), "relative")}>
        <input
          id={id}
          type="checkbox"
          {...fieldAria(id, { error, required })}
          checked={checked}
          onChange={onChange}
          disabled={isReadOnly || undefined}
          className={hiddenNativeInputStyles}
        />
        <CheckboxBox checked={checked} isInvalid={Boolean(error)} />
        <span className={checkboxTextStyles}>
          <span
            className={textStyles({ variant: "bodySmall", tone: checked ? "primary" : "body" })}
          >
            {label}
          </span>
          {detail ? (
            <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>{detail}</span>
          ) : null}
        </span>
      </label>
      <FieldMessage id={id} error={error} />
    </div>
  );
}
