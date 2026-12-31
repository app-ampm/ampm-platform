import { useId, type ComponentRef, type Ref } from "react";
import { Pressable, View, type PressableProps } from "react-native";

import { announcementText } from "../../hooks/use-announce";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import { spacePress } from "../../lib/space-press";
import { Icon } from "../icon";
import { FieldMessage } from "../input/input.parts";
import { Text } from "../text";
import { checkboxBoxStyles, checkboxRowStyles, checkboxTextStyles } from "./checkbox.styles";

export interface CheckboxProps extends Omit<
  PressableProps,
  | "children"
  | "disabled"
  | "style"
  | "onPress"
  | "accessibilityRole"
  | "accessibilityState"
  | "aria-checked"
  | "aria-disabled"
> {
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  /** Beside the box; also the name screen readers hear. */
  readonly label: string;
  /** A quieter line under the label. */
  readonly description?: string | undefined;
  /**
   * Leaves the box alone, 44 square, where the row beside it already says what it ticks (a task in a
   * list). The label is still what screen readers hear.
   */
  readonly hideLabel?: boolean | undefined;
  /** For one line of a list to work through: a bold label, struck through once it is ticked. */
  readonly strikesWhenTicked?: boolean | undefined;
  /** For one of several choices in a list: its name is bold even where no line under it explains it. */
  readonly isChoice?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** Turns the box's line the alert colour and shows the message under the label; announced. */
  readonly errorText?: string | undefined;
  readonly ref?: Ref<ComponentRef<typeof Pressable>> | undefined;
  /** Classes for the whole block (the row and its message). */
  readonly className?: string;
}

interface BoxProps {
  readonly checked: boolean;
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly testID: string | undefined;
}

function CheckboxBox({ checked, invalid, disabled, testID }: BoxProps) {
  return (
    <View
      className={checkboxBoxStyles({ checked, invalid, disabled })}
      testID={testID ? `${testID}-box` : undefined}
    >
      {checked ? <Icon name="check" size="sm" tone="onBrand" /> : null}
    </View>
  );
}

interface TextProps {
  readonly label: string;
  readonly description: string | undefined;
  readonly descriptionId: string;
  readonly disabled: boolean;
  /** Undefined for a plain label; whether it is ticked for one that is struck through then. */
  readonly isStruck: boolean | undefined;
  readonly isChoice: boolean;
}

/**
 * A plain label is a sentence to agree to, or a choice's name over the line that explains it; a step's is bold, and quiet
 * with a line through it once done.
 */
function CheckboxLabel({
  label,
  disabled,
  isStruck,
  isNamed,
}: Pick<TextProps, "label" | "disabled" | "isStruck"> & { readonly isNamed: boolean }) {
  if (isStruck === undefined) {
    return (
      <Text
        variant="bodySmall"
        weight={isNamed ? "semibold" : undefined}
        tone={disabled ? "disabled" : isNamed ? "primary" : "body"}
      >
        {label}
      </Text>
    );
  }
  return (
    <Text
      weight="bold"
      tone={isStruck ? "muted" : "primary"}
      className={isStruck ? "line-through" : ""}
    >
      {label}
    </Text>
  );
}

function CheckboxText({ description, descriptionId, isChoice, ...words }: TextProps) {
  const { disabled } = words;
  return (
    <View className={checkboxTextStyles}>
      <CheckboxLabel {...words} isNamed={isChoice || Boolean(description)} />
      {description ? (
        <Text variant="bodySmall" tone={disabled ? "disabled" : "muted"} nativeID={descriptionId}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}

/** The error under the label: a spacer as wide as the box keeps it in line with the label. */
interface ErrorProps {
  readonly id: string;
  readonly text: string;
  readonly isHidden: boolean;
}

function CheckboxError({ id, text, isHidden }: ErrorProps) {
  return (
    <View className="flex-row gap-3">
      <View className="w-5.5" />
      <View className="flex-1">
        <FieldMessage id={id} text={text} isError isHidden={isHidden} />
      </View>
    </View>
  );
}

interface RowProps extends Omit<CheckboxProps, "className"> {
  readonly descriptionId: string;
  readonly messageId: string;
}

type RowAccessibilityInput = Pick<
  RowProps,
  | "checked"
  | "label"
  | "accessibilityLabel"
  | "description"
  | "errorText"
  | "descriptionId"
  | "messageId"
> & { readonly disabled: boolean; readonly hideLabel: boolean };

/**
 * What screen readers hear: a checkbox and its state, named by the label, then error and description.
 * The state is aria-*, not accessibilityState: React Native maps it to the native state, and
 * react-native-web (which drops accessibilityState) writes it for the browser.
 */
function rowAccessibility(row: RowAccessibilityInput) {
  const { checked, disabled, description, errorText } = row;
  const isDescribed = description && !row.hideLabel;
  const describedBy = [isDescribed && row.descriptionId, errorText && row.messageId].filter(
    Boolean,
  );
  return {
    accessibilityRole: "checkbox" as const,
    "aria-checked": checked,
    "aria-disabled": disabled,
    accessibilityLabel: row.accessibilityLabel ?? row.label,
    accessibilityHint: announcementText(errorText, description) || undefined,
    "aria-invalid": Boolean(errorText),
    ...(describedBy.length > 0 ? { "aria-describedby": describedBy.join(" ") } : {}),
  };
}

/** The pressable row: the box, then the label and description unless they are left out. */
function CheckboxRow({
  checked,
  onCheckedChange,
  label,
  description,
  hideLabel = false,
  strikesWhenTicked = false,
  isChoice = false,
  disabled = false,
  errorText,
  accessibilityLabel,
  testID,
  descriptionId,
  messageId,
  ...rest
}: RowProps) {
  const spoken = {
    checked,
    disabled,
    label,
    accessibilityLabel,
    description,
    errorText,
    hideLabel,
  };
  const change = useUnsavedField(checked, onCheckedChange);
  const toggle = () => change(!checked);
  const isStruck = strikesWhenTicked ? checked : undefined;
  return (
    <Pressable
      {...rowAccessibility({ ...spoken, descriptionId, messageId })}
      {...spacePress(disabled ? undefined : toggle)}
      {...rest}
      disabled={disabled}
      onPress={toggle}
      className={checkboxRowStyles({ disabled, hideLabel })}
      testID={testID}
    >
      <CheckboxBox {...{ checked, disabled, testID }} invalid={Boolean(errorText)} />
      {hideLabel ? null : (
        <CheckboxText {...{ label, description, descriptionId, disabled, isStruck, isChoice }} />
      )}
    </Pressable>
  );
}

/**
 * A tick box: gold with a dark tick when ticked (dark on ivory), a line when not, the label beside it. An error turns the line and a message under the label the alert colour and is
 * announced. The whole row is the target, at least 44 tall;
 * screen readers hear a checkbox with its state, the description and the error; the web shows the
 * ring on keyboard focus.
 *
 *   <Checkbox label="I'd like a demo of hotel discovery" checked={demo} onCheckedChange={setDemo} />
 *   <Checkbox label="I've read the privacy notice" checked={consent} onCheckedChange={setConsent} errorText={errors.consent} />
 *   <Checkbox label="Permit in hand" strikesWhenTicked checked={step.isDone} onCheckedChange={tick} />
 *   <Checkbox label={`Done: ${task.title}`} hideLabel checked={isDone} onCheckedChange={tick} />
 */
export function Checkbox({ className, ...row }: CheckboxProps) {
  const descriptionId = useId();
  const messageId = useId();
  return (
    <View className={cn("gap-1", className)}>
      <CheckboxRow {...row} descriptionId={descriptionId} messageId={messageId} />
      {row.errorText ? (
        <CheckboxError
          id={messageId}
          text={row.errorText}
          isHidden={isHiddenFromVoiceOver({ className })}
        />
      ) : null}
    </View>
  );
}
