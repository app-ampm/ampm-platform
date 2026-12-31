import { useId, type ComponentRef, type ReactNode, type Ref } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";

import { useMergedRef } from "../../hooks/use-merged-ref";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import { useGround } from "../../theme/ground";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import { FieldLabel, FieldMessage, requiredLabel, useFocused } from "./input.parts";
import {
  fieldAffixStyles,
  fieldDividerStyles,
  fieldPrefixTextStyles,
  fieldStyles,
  fieldTextStyles,
  type FieldLook,
  type FieldState,
  type InputSize,
} from "./input.styles";
import { useExampleText } from "./use-example-text";

export interface InputProps extends Omit<TextInputProps, "editable" | "className"> {
  readonly label: string;
  readonly helpText?: string | undefined;
  /**
   * What to do ("Choose a date") or an example that says it is one ("e.g. 300"). A bare "300" makes an
   * empty box look filled in.
   */
  readonly placeholder?: string | undefined;
  /** Shown instead of the help text, behind an icon; marks the field invalid and is announced. */
  readonly errorText?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly size?: InputSize | undefined;
  /**
   * `search`, the pill over a list, is what a field with the search icon looks like unless this says;
   * `bar` is a field of a desk's search bar, its label inside; `row` a line of a phone's card, its label
   * at the left of what is typed.
   */
  readonly look?: FieldLook | undefined;
  readonly leadingIcon?: IconName | undefined;
  /** Fixed text before the value, such as "+91", muted with a divider after it. */
  readonly prefix?: string | undefined;
  /** What stands at the field's start inside its frame, past an icon or a prefix: a phone number's country. */
  readonly leading?: ReactNode | undefined;
  /** What stands at the field's end inside its frame: the way to a calendar. */
  readonly trailing?: ReactNode | undefined;
  readonly ref?: Ref<ComponentRef<typeof TextInput>> | undefined;
  /** Classes for the whole field block (label, frame, message). */
  readonly className?: string | undefined;
}

function FieldPrefix({ text, disabled }: { readonly text: string; readonly disabled: boolean }) {
  return (
    <View className={fieldAffixStyles}>
      <Text
        variant="body"
        tone="inherit"
        className={cn(fieldPrefixTextStyles, disabled && "text-muted")}
      >
        {text}
      </Text>
      <View className={fieldDividerStyles} />
    </View>
  );
}

interface TextFieldProps extends Omit<
  InputProps,
  | "helpText"
  | "errorText"
  | "required"
  | "className"
  | "size"
  | "look"
  | "leadingIcon"
  | "prefix"
  | "leading"
  | "trailing"
> {
  readonly look: FieldLook;
  readonly labelId: string;
  /** Set while a help or error message is shown, so the input can point at it. */
  readonly messageId: string | undefined;
  readonly hasError: boolean;
  readonly disabled: boolean;
  readonly required: boolean;
}

/**
 * What an email field types with unless the screen says otherwise: no autocorrect, spell check or
 * capitals. A phone keyboard otherwise "corrects" words inside an address and adds a space after one
 * it suggests, and the API refuses the address it gets.
 */
const EMAIL_TYPING = { autoCorrect: false, spellCheck: false, autoCapitalize: "none" } as const;

/**
 * The text input itself: labelled by the label, described by the message. Its placeholder, cursor and
 * selection take their colours from classes, so they follow the card the field sits on. A
 * required field is named "…, required" on iOS and Android and is aria-required on the web, where
 * the label element names it (aria-labelledby wins over the accessibilityLabel there). An email field
 * (`keyboardType="email-address"`) types without autocorrect (EMAIL_TYPING).
 */
function FieldTextInput({
  look,
  label,
  labelId,
  messageId,
  hasError,
  disabled,
  required,
  multiline,
  accessibilityLabel,
  ...rest
}: TextFieldProps) {
  const ground = useGround();
  const example = useExampleText({ ...rest, multiline });
  return (
    <TextInput
      keyboardAppearance={ground === "day" ? "light" : undefined} // an iPhone's is dark, as the app is
      className={fieldTextStyles({ look, disabled, multiline: multiline === true })}
      multiline={multiline}
      editable={!disabled}
      accessibilityLabel={accessibilityLabel ?? requiredLabel(label, required)}
      accessibilityLabelledBy={labelId}
      accessibilityState={{ disabled }}
      aria-invalid={hasError}
      aria-required={required}
      {...(messageId ? { "aria-describedby": messageId } : {})}
      {...(rest.keyboardType === "email-address" ? EMAIL_TYPING : {})}
      {...rest}
      {...example}
    />
  );
}

interface ControlProps extends TextFieldProps {
  readonly size: InputSize;
  readonly leadingIcon: IconName | undefined;
  readonly prefix: string | undefined;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
}

function fieldState(disabled: boolean, hasError: boolean, focused: boolean): FieldState {
  if (disabled) return "disabled";
  if (hasError) return "error";
  return focused ? "focused" : "default";
}

/** In a search bar the label stands over what is typed, in a card's row before it; else above the frame. */
function FieldWords({
  look,
  label,
  children,
}: {
  readonly look: FieldLook;
  readonly label: string;
  readonly children: ReactNode;
}) {
  if (look === "row")
    return (
      <>
        <Text variant="label" weight="bold" className="shrink-0 text-md" aria-hidden>
          {label}
        </Text>
        {children}
      </>
    );
  if (look !== "bar") return children;
  return (
    <View className="min-w-0 flex-1">
      <Text variant="caption" tone="muted" numberOfLines={1} aria-hidden className="lg:text-xs">
        {label}
      </Text>
      {children}
    </View>
  );
}

const ICON_TONE = {
  field: "onFieldMuted",
  search: "muted",
  bar: "accent",
  row: "muted",
} as const;

interface LeadingIconProps {
  readonly name: IconName | undefined;
  readonly look: FieldLook;
  readonly isMultiline: boolean;
  readonly disabled: boolean;
}

/** On a multiline field the icon lines up with the first line of text, not the middle. */
function LeadingIcon({ name, look, isMultiline, disabled }: LeadingIconProps) {
  if (!name) return null;
  return (
    <Icon
      name={name}
      tone={disabled ? "muted" : ICON_TONE[look]}
      className={isMultiline ? "mt-3.5" : undefined}
    />
  );
}

/**
 * The frame with the optional icon or prefix and the text input; owns the focus state. A press anywhere
 * on it, its icon and label included, starts typing, as on a plain field. It is no button of its own: a
 * screen reader and the Tab key go to the text input.
 */
function FieldControl({
  size,
  look,
  leadingIcon,
  prefix,
  leading,
  trailing,
  onFocus,
  onBlur,
  ref,
  ...input
}: ControlProps) {
  const field = useMergedRef(ref);
  const focus = useFocused(onFocus, onBlur);
  const ground = useGround();
  const isMultiline = input.multiline === true;
  const state = fieldState(input.disabled, input.hasError, focus.focused);
  return (
    <Pressable
      accessible={false}
      tabIndex={-1}
      onPress={input.disabled ? undefined : () => field.own.current?.focus()}
      className={cn(
        fieldStyles({ look, state, size, multiline: isMultiline, ground }),
        "web:cursor-text",
        trailing ? "gap-1 pr-1" : undefined,
      )}
    >
      <LeadingIcon {...{ name: leadingIcon, look, isMultiline, disabled: input.disabled }} />
      {prefix ? <FieldPrefix text={prefix} disabled={input.disabled} /> : null}
      {leading}
      <FieldWords look={look} label={input.label}>
        <FieldTextInput
          {...input}
          ref={field.attach}
          look={look}
          onFocus={focus.handleFocus}
          onBlur={focus.handleBlur}
        />
      </FieldWords>
      {trailing}
    </Pressable>
  );
}

/**
 * A labelled text field, cream whatever it stands on; focus is the focus colour plus
 * the ring; an error turns the edge the alert colour, puts one line with an icon under the field, and
 * keeps what was typed; disabled is a dashed edge. The error names the fix ("Enter a 10-digit mobile
 * number"). With the search icon it is the pill over a list, whose label is for screen readers only.
 *
 * The label is tied to the input for screen readers; the error is a live region and is announced on
 * iOS (useAnnounce), unless the field's className hides the whole block (isHiddenFromVoiceOver).
 * Only className hides the whole field: `style`, `aria-hidden` and `accessibilityElementsHidden` go
 * to the text input alone, so the label and the error stay reachable and the error is still spoken.
 * A hidden ancestor is not seen, so render a hidden form step conditionally. Every state keeps the
 * 44px target.
 *
 *   <Input label="Mobile number" prefix="+91" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} />
 *   <Input label="Email" keyboardType="email-address" value={email} onChangeText={setEmail} errorText={errors.email} />
 *   <Input label="Anything else we should know?" multiline value={notes} onChangeText={setNotes} />
 */
export function Input({
  label,
  helpText,
  errorText,
  disabled = false,
  required = false,
  size = "md",
  leadingIcon,
  look = leadingIcon === "search" ? "search" : "field",
  prefix,
  leading,
  trailing,
  className,
  ...control
}: InputProps) {
  const labelId = useId();
  const messageId = useId();
  const change = useUnsavedField(control.value, control.onChangeText, leadingIcon !== "search");
  const message = errorText ?? helpText;
  const hasError = Boolean(errorText);
  // Only className reaches the whole block; the other props stop at the text input, leaving the
  // label and the error message reachable, so they do not silence the error.
  const isHidden = isHiddenFromVoiceOver({ className });
  return (
    <View className={cn("gap-2", className)}>
      <FieldLabel
        id={labelId}
        label={label}
        required={required}
        disabled={disabled}
        hidden={look !== "field"}
      />
      <FieldControl
        {...control}
        onChangeText={change}
        label={label}
        labelId={labelId}
        messageId={message ? messageId : undefined}
        hasError={hasError}
        disabled={disabled}
        required={required}
        size={size}
        look={look}
        leadingIcon={leadingIcon}
        prefix={prefix}
        leading={leading}
        trailing={trailing}
      />
      <FieldMessage id={messageId} text={message} isError={hasError} isHidden={isHidden} />
    </View>
  );
}
