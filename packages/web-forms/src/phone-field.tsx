import {
  cn,
  fieldAffixStyles,
  fieldDividerStyles,
  fieldPrefixTextStyles,
  fieldStyles,
  fieldTextStyles,
} from "@ampm/ui/styles";

import { fieldAria } from "./field-message";
import { FieldShell } from "./field-shell";
import { hiddenNativeInputStyles, peerFocusRingStyles } from "./peer-focus.styles";
import { useFieldFrame } from "./line-fields";
import { useIsReadOnly } from "./read-only";
import { SiteIcon } from "./site-icon";
import { frameStateOf } from "./text-field";

/** A country and the code before its numbers: a line of `DIAL_CODES` from @ampm/core. */
export interface PhoneCountry {
  readonly iso: string;
  readonly name: string;
  readonly code: string;
}

export interface PhoneFieldProps {
  /** The number's id: the label points at it; the country list is `<id>-country`. */
  readonly id: string;
  readonly label: string;
  /** The number as typed, without its country's code. */
  readonly value: string;
  readonly onChange: (event: { target: { value: string } }) => void;
  /** The chosen country's two letters. */
  readonly country: string;
  readonly countries: readonly PhoneCountry[];
  readonly onCountryChange: (event: { target: { value: string } }) => void;
  /** The country list's own name for screen readers ("Country of the number"). */
  readonly countryLabel: string;
  readonly error?: string | undefined;
  readonly help?: string | undefined;
  /** Announced as required (aria-required); the form validates with its schema, not the browser. */
  readonly required?: boolean | undefined;
  readonly optionalText?: string | undefined;
  /** Placement in the form's grid. */
  readonly className?: string | undefined;
}

/**
 * The country list's id, from the number's.
 *
 * @example
 * phoneCountryId("phone"); // "phone-country"
 */
export function phoneCountryId(id: string): string {
  return `${id}-country`;
}

type CountryListProps = Pick<
  PhoneFieldProps,
  "id" | "country" | "countries" | "onCountryChange" | "countryLabel"
> & { readonly describedBy: string | undefined };

/**
 * The code before the number. What is seen is "+91" alone; what is pressed is the platform's own list of countries, laid
 * over it, so the phone shows its wheel and a keyboard finds a country by its first letters.
 */
function CountryList(props: CountryListProps) {
  const { id, country, countries, onCountryChange, countryLabel, describedBy } = props;
  const isReadOnly = useIsReadOnly();
  const chosen = countries.find(({ iso }) => iso === country);
  return (
    <span className="relative flex min-w-touch shrink-0 self-stretch">
      <select
        id={phoneCountryId(id)}
        aria-label={countryLabel}
        aria-describedby={describedBy}
        value={country}
        onChange={onCountryChange}
        disabled={isReadOnly || undefined}
        className={cn(hiddenNativeInputStyles, "size-full")}
      >
        {countries.map(({ iso, name, code }) => (
          <option key={iso} value={iso} className="bg-field text-field-ink">
            {`${name} (+${code})`}
          </option>
        ))}
      </select>
      <span aria-hidden className={cn("flex items-center gap-1 rounded-sm", peerFocusRingStyles)}>
        <span className={fieldPrefixTextStyles}>{`+${chosen?.code ?? ""}`}</span>
        <SiteIcon name="chevron-down" className="size-4 text-field-muted" />
      </span>
    </span>
  );
}

/**
 * A mobile number from any country (D-442): the country's code with its list, a rule, then the number, in one field. A form
 * that takes Indian mobiles only uses `MobileField`. The browser may fill in the whole number with its code, so the form
 * reads what arrives with `readTypedPhone` from @ampm/core.
 *
 *   <PhoneField id="phone" label="Mobile number" value={phone} onChange={…} country={country}
 *     countries={DIAL_CODES} onCountryChange={…} countryLabel="Country of the number" error={errors.phone} />
 */
export function PhoneField(props: PhoneFieldProps) {
  const { id, label, value, onChange, error, help, required, optionalText, className } = props;
  const aria = fieldAria(id, { error, help, required });
  const isReadOnly = useIsReadOnly();
  const look = useFieldFrame();
  return (
    <FieldShell {...{ id, label, optionalText, error, help, className }}>
      <div className={fieldStyles({ look, state: frameStateOf(error, isReadOnly) })}>
        <CountryList {...props} describedBy={aria["aria-describedby"]} />
        <span aria-hidden className={fieldAffixStyles}>
          <span className={fieldDividerStyles} />
        </span>
        <input
          id={id}
          {...aria}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={onChange}
          readOnly={isReadOnly || undefined}
          className={cn(fieldTextStyles({ look }), "min-w-0 tabular-nums")}
        />
      </div>
    </FieldShell>
  );
}
