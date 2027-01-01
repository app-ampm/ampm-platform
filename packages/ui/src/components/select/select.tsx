import { useId, useState, type ComponentRef, type Ref } from "react";
import { Pressable, View } from "react-native";

import { uiCopy } from "../../copy";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import { ChoiceRow, type ChoiceRowLook } from "../choice-row";
import { Icon, type IconName } from "../icon";
import { FieldLabel, FieldMessage, requiredLabel } from "../input/input.parts";
import { fieldStyles, type FieldState, type InputSize } from "../input/input.styles";
import { Text } from "../text";
import { ValueLine, ValuePill } from "../value-pill";
import { SelectSheet, type SelectOption } from "./select-sheet";

export type { SelectOption } from "./select-sheet";

export interface SelectProps<T extends string> {
  readonly label: string;
  /** Where something beside it names it already, such as a table's row. Screen readers still hear the label. */
  readonly hideLabel?: boolean | undefined;
  /** The chosen value, or null for none (the placeholder shows). */
  readonly value: T | null;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (value: T) => void;
  readonly placeholder?: string | undefined;
  readonly helpText?: string | undefined;
  /** Shown instead of the help text, behind an icon; marks the field invalid and is announced. */
  readonly errorText?: string | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly size?: InputSize | undefined;
  /** Show a search box above the options (for long lists). */
  readonly searchable?: boolean | undefined;
  readonly searchLabel?: string | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly emptyLabel?: string | undefined;
  readonly noMatchesLabel?: string | undefined;
  /** The option sheet's title; the field label by default. */
  readonly sheetTitle?: string | undefined;
  readonly leadingIcon?: IconName | undefined;
  /**
   * `field` (default): a form's labelled field. `row` and `bar`: a search's choice, as `ChoiceRow` draws
   * it, with the label over the value and no message. `pill`: a choice over a list, as `ValuePill` draws it.
   * `line`: what a whole page is about, quiet words over its title (`ValueLine`), the label only heard.
   */
  readonly look?: "field" | "pill" | "line" | ChoiceRowLook | undefined;
  /** A `line`: what it says of the chosen option, where that is more than its label. */
  readonly valueText?: string | undefined;
  /** A `pill`: whether the value narrows the list, which gives it an edge. */
  readonly isOn?: boolean | undefined;
  readonly testID?: string | undefined;
  /** Classes for the whole field block (label, trigger, message). */
  readonly className?: string | undefined;
  /** A ref to the focusable trigger — for focus-on-error and the like, matching Input. */
  readonly ref?: Ref<ComponentRef<typeof Pressable>> | undefined;
}

function triggerState(disabled: boolean, hasError: boolean): FieldState {
  if (disabled) return "disabled";
  if (hasError) return "error";
  return "default";
}

interface SelectTriggerProps {
  readonly label: string;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly hasError: boolean;
  readonly size: InputSize;
  readonly open: boolean;
  readonly text: string;
  readonly hasValue: boolean;
  readonly leadingIcon: IconName | undefined;
  readonly messageId: string;
  readonly hasMessage: boolean;
  readonly testID: string | undefined;
  readonly onPress: () => void;
  readonly triggerRef: Ref<ComponentRef<typeof Pressable>> | undefined;
}

/** The field trigger: the chosen option or the placeholder, with a chevron; shares the Input frame. */
function SelectTrigger(props: SelectTriggerProps) {
  const { label, required, disabled, hasError, size, open, text, hasValue } = props;
  const hint = disabled ? "muted" : "onFieldMuted";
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
      accessibilityLabel={`${requiredLabel(label, required)}: ${text}`}
      aria-invalid={hasError}
      aria-describedby={props.hasMessage ? props.messageId : undefined}
      testID={props.testID}
    >
      {props.leadingIcon ? <Icon name={props.leadingIcon} tone={hint} /> : null}
      <Text
        variant="body"
        weight={hasValue ? "semibold" : "medium"}
        tone={hasValue && !disabled ? "onField" : hint}
        numberOfLines={1}
        className="flex-1"
      >
        {text}
      </Text>
      <Icon name="chevron-down" tone={hint} />
    </Pressable>
  );
}

interface SelectPartProps<T extends string> {
  readonly select: SelectProps<T>;
  readonly text: string;
  readonly hasValue: boolean;
  readonly open: boolean;
  readonly onOpen: () => void;
}

/** A choice over a list, a page's or a search's: `ValuePill`, `ValueLine` or `ChoiceRow` opening the options. */
function SelectChoice<T extends string>({ select, text, open, onOpen }: SelectPartProps<T>) {
  if (select.look === "pill") {
    return (
      <ValuePill
        ref={select.ref}
        label={select.label}
        value={text}
        isOn={select.isOn}
        expanded={open}
        onPress={onOpen}
        className={select.className}
        testID={select.testID}
      />
    );
  }
  if (select.look === "line") {
    return (
      <ValueLine
        ref={select.ref}
        label={select.label}
        value={select.valueText ?? text}
        expanded={open}
        onPress={onOpen}
        className={select.className}
        testID={select.testID}
      />
    );
  }
  return (
    <ChoiceRow
      ref={select.ref}
      label={select.label}
      value={text}
      look={select.look === "bar" ? "bar" : "row"}
      expanded={open}
      onPress={onOpen}
      // Its share of the card's width is the frame's; in there it is as tall as its words.
      className={cn("basis-auto", select.className)}
      testID={select.testID}
    />
  );
}

/** A form's field: the label, the trigger in the Input's frame, and the help or error under it. */
function SelectField<T extends string>({
  select,
  text,
  hasValue,
  open,
  onOpen,
}: SelectPartProps<T>) {
  const { label, required = false, disabled = false, size = "md", className } = select;
  const named = { label, required, disabled };
  const labelId = useId();
  const messageId = useId();
  const message = select.errorText ?? select.helpText;
  const hasError = Boolean(select.errorText);
  return (
    <>
      <FieldLabel id={labelId} {...named} hidden={select.hideLabel ?? false} />
      <SelectTrigger
        {...named}
        hasError={hasError}
        size={size}
        open={open}
        text={text}
        hasValue={hasValue}
        leadingIcon={select.leadingIcon}
        messageId={messageId}
        hasMessage={Boolean(message)}
        testID={select.testID}
        onPress={onOpen}
        triggerRef={select.ref}
      />
      <FieldMessage
        id={messageId}
        text={message}
        isError={hasError}
        isHidden={isHiddenFromVoiceOver({ className })}
      />
    </>
  );
}

/** Its place among its neighbours: a field takes its row, a choice of a search shares the card with the others. */
const selectFrame = {
  field: "gap-2",
  pill: "gap-2",
  line: "items-start",
  row: "grow basis-30",
  bar: "flex-1",
} as const;

/**
 * A single-value select: a labelled field trigger (the chosen option or the placeholder, with a
 * chevron) that opens a sheet of options as a radio group, optionally filtered by a search box. It
 * shares the Input field frame (the focus ring, the alert edge, the dashed disabled edge) and takes its
 * label, help and error exactly like Input, so it drops in beside the other form fields. In a search card
 * or bar it takes `look="row"` or `look="bar"` instead (`ChoiceRow`), over a list `look="pill"`. For a small fixed set shown inline,
 * reach for a segmented control or chips instead. Strings are props.
 *
 *   <Select label="Destination" value={id} options={options} onChange={setId} errorText={error} />
 *   <Select look="row" label="Place" leadingIcon="map-pin" value={id} options={places} onChange={setId} />
 *   <Select look="line" label="Wedding" valueText="Rhea & Aarav, 12 to 14 February 2027" value={id} options={weddings} onChange={setId} />
 *   <Select look="pill" label="Stage" value={stage} isOn={stage !== "all"} options={stages} onChange={setStage} />
 */
export function Select<T extends string>(props: SelectProps<T>) {
  const { label, value, options, look = "field" } = props;
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value) ?? null;
  const part = {
    select: props,
    text: selected ? selected.label : (props.placeholder ?? uiCopy.select.placeholder),
    hasValue: selected !== null,
    open,
    onOpen: () => setOpen(true),
  };
  const change = useUnsavedField(value, props.onChange);
  const choose = (next: T): void => {
    change(next);
    setOpen(false);
  };
  return (
    <View className={cn(selectFrame[look], look === "field" && props.className)}>
      {look === "field" ? <SelectField {...part} /> : <SelectChoice {...part} />}
      <SelectSheet
        open={open}
        onClose={() => setOpen(false)}
        title={props.sheetTitle ?? label}
        options={options}
        value={value}
        onChoose={choose}
        searchable={props.searchable ?? false}
        searchLabel={props.searchLabel ?? uiCopy.select.search}
        searchPlaceholder={props.searchPlaceholder ?? uiCopy.select.search}
        emptyLabel={props.emptyLabel ?? uiCopy.select.empty}
        noMatchesLabel={props.noMatchesLabel ?? uiCopy.select.noMatches}
        testID={props.testID}
      />
    </View>
  );
}
