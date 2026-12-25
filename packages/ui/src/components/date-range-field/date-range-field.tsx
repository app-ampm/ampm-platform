import { useId, useState, type ComponentRef, type Ref } from "react";
import { Pressable, View } from "react-native";

import { uiCopy } from "../../copy";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { FieldLabel, FieldMessage, requiredLabel } from "../input/input.parts";
import { fieldStyles, type FieldState, type InputSize } from "../input/input.styles";
import { Text } from "../text";
import { ValuePill } from "../value-pill";
import {
  DATE_RANGE_PRESET_KEYS,
  rangeLabel,
  type DateRange,
  type DateRangePreset,
} from "./date-range";
import { DateRangeSheet } from "./date-range-sheet";

const DEFAULT_PRESETS: readonly DateRangePreset[] = DATE_RANGE_PRESET_KEYS.map((key) => ({
  key,
  label: uiCopy.dateRange.presets[key],
}));

export interface DateRangeFieldProps {
  readonly label: string;
  readonly value: DateRange;
  readonly onChange: (value: DateRange) => void;
  /** Injected for deterministic presets/labels; defaults to Date.now() at render. */
  readonly now?: number | undefined;
  readonly presets?: readonly DateRangePreset[] | undefined;
  /** The first day its calendars offer: today, for a wedding still to come. */
  readonly earliest?: string | undefined;
  readonly helpText?: string | undefined;
  readonly errorText?: string | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly size?: InputSize | undefined;
  readonly sheetTitle?: string | undefined;
  /** `field` (default): a form's labelled field. `pill`: a choice over a list, with no message (`ValuePill`). */
  readonly look?: "field" | "pill" | undefined;
  readonly testID?: string | undefined;
  readonly ref?: Ref<ComponentRef<typeof Pressable>> | undefined;
  readonly className?: string | undefined;
}

function triggerState(disabled: boolean, hasError: boolean): FieldState {
  if (disabled) return "disabled";
  if (hasError) return "error";
  return "default";
}

interface RangeTriggerProps {
  readonly label: string;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly hasError: boolean;
  readonly size: InputSize;
  readonly open: boolean;
  readonly text: string;
  /** The spoken form of `text` for the accessible name (the arrow glyph read as " to "). */
  readonly spoken: string;
  readonly messageId: string;
  readonly hasMessage: boolean;
  readonly testID: string | undefined;
  readonly triggerRef: Ref<ComponentRef<typeof Pressable>> | undefined;
  readonly onPress: () => void;
}

/** The field trigger: the current range label, with a chevron; shares the Input field frame. */
function RangeTrigger(props: RangeTriggerProps) {
  const { label, required, disabled, hasError, size, open, text } = props;
  return (
    <Pressable
      ref={props.triggerRef}
      className={fieldStyles({ state: triggerState(disabled, hasError), size })}
      onPress={disabled ? undefined : props.onPress}
      disabled={disabled}
      accessibilityRole="button"
      // aria-*, not accessibilityState, which react-native-web drops: a browser must hear it too.
      aria-expanded={open}
      accessibilityState={{ disabled }}
      accessibilityLabel={`${requiredLabel(label, required)}: ${props.spoken}`}
      aria-invalid={hasError}
      aria-describedby={props.hasMessage ? props.messageId : undefined}
      testID={props.testID}
    >
      <Text
        variant="body"
        weight="semibold"
        tone={disabled ? "muted" : "onField"}
        numberOfLines={1}
        className="flex-1"
      >
        {text}
      </Text>
      <Icon name="chevron-down" tone={disabled ? "muted" : "onFieldMuted"} />
    </Pressable>
  );
}

interface RangePartProps {
  readonly field: DateRangeFieldProps;
  readonly open: boolean;
  readonly text: string;
  readonly spoken: string;
  readonly onOpen: () => void;
}

/** A choice over a list: `ValuePill` opening the dates, on while there is a range. */
function RangePill({ field, open, text, spoken, onOpen }: RangePartProps) {
  return (
    <ValuePill
      ref={field.ref}
      label={field.label}
      value={text}
      spoken={spoken}
      isOn={Boolean(field.value.from ?? field.value.to)}
      expanded={open}
      onPress={onOpen}
      testID={field.testID}
    />
  );
}

/** A form's field: the label, the trigger in the Input's frame, and the help or error under it. */
function RangeField({ field, open, text, spoken, onOpen }: RangePartProps) {
  const { label, required = false, disabled = false, size = "md" } = field;
  const labelId = useId();
  const messageId = useId();
  const message = field.errorText ?? field.helpText;
  const hasError = Boolean(field.errorText);
  return (
    <>
      <FieldLabel id={labelId} label={label} required={required} disabled={disabled} />
      <RangeTrigger
        label={label}
        required={required}
        disabled={disabled}
        hasError={hasError}
        size={size}
        open={open}
        text={text}
        spoken={spoken}
        messageId={messageId}
        hasMessage={Boolean(message)}
        testID={field.testID}
        triggerRef={field.ref}
        onPress={onOpen}
      />
      <FieldMessage
        id={messageId}
        text={message}
        isError={hasError}
        isHidden={isHiddenFromVoiceOver({ className: field.className })}
      />
    </>
  );
}

/**
 * A date-range field: a labelled trigger showing the chosen range (a preset's label, or "from → to")
 * that opens a sheet of quick presets (All time, Last 7/30/90 days, This month/year) plus a custom
 * from/to entry. It shares the Input field frame and parts and emits a `{ from, to }` of YYYY-MM-DD
 * bounds; "All time" is the empty range. The preset labels (via `presets`) and the field label, help
 * and error are overridable; the custom-entry labels default from uiCopy, and `now` is injectable for
 * tests. Over a list it takes `look="pill"`. For a single date, use a DateInput; for a small fixed choice, a Select.
 *
 *   <DateRangeField label="Date range" value={range} onChange={setRange} />
 *   <DateRangeField look="pill" label="Wedding" value={range} onChange={setRange} />
 */
export function DateRangeField(props: DateRangeFieldProps) {
  const { label, value, look = "field" } = props;
  const now = props.now ?? Date.now();
  const presets = props.presets ?? DEFAULT_PRESETS;
  const [open, setOpen] = useState(false);
  const change = useUnsavedField(`${value.from ?? ""}/${value.to ?? ""}`, props.onChange);
  const part: RangePartProps = {
    field: props,
    open,
    text: rangeLabel(value, now, presets),
    spoken: rangeLabel(value, now, presets, "to"),
    onOpen: () => setOpen(true),
  };
  return (
    <View className={cn("gap-2", props.className)}>
      {look === "pill" ? <RangePill {...part} /> : <RangeField {...part} />}
      <DateRangeSheet
        open={open}
        onClose={() => setOpen(false)}
        title={props.sheetTitle ?? label}
        value={value}
        now={now}
        presets={presets}
        earliest={props.earliest}
        onChange={change}
        testID={props.testID}
      />
    </View>
  );
}
