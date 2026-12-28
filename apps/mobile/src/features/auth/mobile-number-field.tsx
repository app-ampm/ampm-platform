import { Input } from "@ampm/ui";

export interface MobileNumberFieldProps {
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  /** Under the field: not ten digits, or the API's refusal. */
  readonly errorText: string | undefined;
  /** The keyboard's return key: send the code. */
  readonly onSubmitEditing: () => void;
}

/**
 * The client's mobile number, with the +91 the schema assumes for ten digits (`indianPhone`), in the dev demo's Sign in /
 * Sign up form. AMPM's own client sign-in takes a mobile of any country or an email (`ClientAddressField`).
 *
 *   <MobileNumberField value={phone} onChangeText={setPhone} errorText={error} onSubmitEditing={send} />
 */
export function MobileNumberField({
  value,
  onChangeText,
  errorText,
  onSubmitEditing,
}: MobileNumberFieldProps) {
  return (
    <Input
      label="Mobile"
      size="lg"
      prefix="+91"
      value={value}
      onChangeText={onChangeText}
      placeholder="e.g. 98765 43210"
      keyboardType="phone-pad"
      autoComplete="tel"
      errorText={errorText}
      onSubmitEditing={onSubmitEditing}
    />
  );
}
