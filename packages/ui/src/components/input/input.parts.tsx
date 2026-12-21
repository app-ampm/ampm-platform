import { useState } from "react";
import { Platform, View } from "react-native";

import { uiCopy } from "../../copy";
import { useAnnounce } from "../../hooks/use-announce";
import { Icon } from "../icon";
import { Text } from "../text";

/**
 * The pieces every form control shares (Input, OtpInput, Checkbox): the label above, the help or error
 * line below, and the focus state that drives the focus edge on native. Internal
 * to the form components; the website reuses the classes in input.styles.ts instead.
 */

interface FieldLabelProps {
  readonly id: string;
  readonly label: string;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** For screen readers only: a search box shows its placeholder instead. */
  readonly hidden?: boolean | undefined;
}

/**
 * A required field's name as a screen reader says it, so its drawn asterisk is never read as "star"; an
 * optional field's name as it is. For a control of the app's own that marks itself required.
 *
 *   requiredLabel("Work email", true); // "Work email, required"
 *   requiredLabel("Company", false); // "Company"
 */
export function requiredLabel(label: string, required: boolean): string {
  return required ? `${label}, ${uiCopy.required}` : label;
}

/**
 * Manrope 700 at 15 (muted while disabled); its id labels the control. A required field's asterisk is drawn for the eye: native screen readers read the label as "…, required", and
 * the web, where the control is named from this text (aria-labelledby), skips the hidden asterisk
 * while the control itself says it is required (aria-required).
 */
export function FieldLabel({
  id,
  label,
  required = false,
  disabled = false,
  hidden = false,
}: FieldLabelProps) {
  const spoken =
    required && Platform.OS !== "web" ? { accessibilityLabel: requiredLabel(label, true) } : {};
  return (
    <Text
      variant="label"
      tone={disabled ? "muted" : "primary"}
      className={hidden ? "native:hidden web:sr-only" : "text-md"}
      nativeID={id}
      {...spoken}
    >
      {label}
      {required ? (
        // The label's own size, or the line would stand taller than an optional field's beside it.
        <Text variant="label" className="text-md" aria-hidden>
          {" *"}
        </Text>
      ) : null}
    </Text>
  );
}

interface FieldMessageProps {
  readonly id: string;
  readonly text: string | undefined;
  readonly isError: boolean;
  /** Set while the control's className hides the whole block, so the error is not spoken. */
  readonly isHidden: boolean;
}

/**
 * The line under a control: muted help, or the error in the alert colour behind an icon. The error is an
 * alert and a live region (Android, the web) and is announced on iOS, where neither speaks.
 */
export function FieldMessage({ id, text, isError, isHidden }: FieldMessageProps) {
  useAnnounce(text, isError && !isHidden);
  if (!text) return null;
  if (!isError) {
    return (
      <Text variant="bodySmall" tone="muted" nativeID={id} accessibilityLiveRegion="none">
        {text}
      </Text>
    );
  }
  return (
    <View className="flex-row items-start gap-2">
      <Icon name="alert-triangle" size="sm" tone="alert" className="pt-0.5" />
      <Text
        variant="label"
        tone="alert"
        nativeID={id}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        className="shrink"
      >
        {text}
      </Text>
    </View>
  );
}

type FocusHandler<Event> = ((event: Event) => void) | null | undefined;

/** Tracks focus for the visual state; the caller's own handlers still run. */
export function useFocused<Event>(onFocus: FocusHandler<Event>, onBlur: FocusHandler<Event>) {
  const [focused, setFocused] = useState(false);
  const handleFocus = (event: Event) => {
    setFocused(true);
    onFocus?.(event);
  };
  const handleBlur = (event: Event) => {
    setFocused(false);
    onBlur?.(event);
  };
  return { focused, handleFocus, handleBlur };
}
