import { useState, type ReactNode } from "react";

import { indiaDay } from "@ampm/core";
import {
  Button,
  DateInput,
  FilterChip,
  FormArea,
  Input,
  Row,
  SegmentedControl,
  Stack,
  Text,
  uiCopy,
  type DateInputProps,
  type InputProps,
} from "@ampm/ui";

import { Panel } from "@/components/panel";

import {
  amountError,
  dateError,
  upcomingDateError,
  type ChoiceOption,
} from "./consultancy-admin.form";

/*
 * The pieces every staff create form shares: the form's card with its submit and cancel, an Input whose
 * error waits until the field is left (with rupee and date variants that check themselves), and two
 * pickers: chips for a longer list, a segmented control for two or three choices. Both pickers start
 * with nothing chosen, so a required choice is always made on purpose.
 */

export interface FormCardProps {
  readonly title: string;
  readonly description?: string | undefined;
  readonly submitLabel: string;
  /** False keeps the submit disabled: a required field is missing or will not parse. */
  readonly ready: boolean;
  /** Why the submit waits, said beside it while `ready` is false. */
  readonly notReadyHint?: string | undefined;
  readonly pending: boolean;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * A create form on a paper card of its own: title, fields, then Cancel and the
 * submit. The submit is deep peacock (`highlight`, as the transition rows), never gold: the page's one
 * gold action is the enquiry's next step, and several forms can be open at once.
 */
export function FormCard({ title, description, children, testID, ...actions }: FormCardProps) {
  return (
    <Panel title={title} testID={testID}>
      {description ? <Text tone="muted">{description}</Text> : null}
      <FormArea gap={4}>
        {children}
        <FormActions {...actions} />
      </FormArea>
    </Panel>
  );
}

/** What a form's Cancel and submit need. */
export type FormActionsProps = Pick<
  FormCardProps,
  "submitLabel" | "ready" | "notReadyHint" | "pending" | "onSubmit" | "onCancel"
>;

/** Cancel, then the submit, with what is still missing beside them. */
export function FormActions(props: FormActionsProps) {
  const { submitLabel, ready, notReadyHint, pending, onSubmit, onCancel } = props;
  return (
    <Row gap={2} justify="end" align="center" wrap>
      {!ready && notReadyHint ? (
        <Text variant="bodySmall" tone="muted" className="min-w-0 flex-1">
          {notReadyHint}
        </Text>
      ) : null}
      <Button variant="secondary" disabled={pending} onPress={onCancel}>
        Cancel
      </Button>
      <Button variant="highlight" loading={pending} disabled={!ready} onPress={onSubmit}>
        {submitLabel}
      </Button>
    </Row>
  );
}

export interface FormInputProps extends Omit<InputProps, "errorText"> {
  /** The line naming what is wrong; shown once the field has been left, while it still applies. */
  readonly error?: string | undefined;
}

/** An Input that holds its error back until the field is first left, so typing is never interrupted. */
export function FormInput({ error, onBlur, ...input }: FormInputProps) {
  const [isLeft, setLeft] = useState(false);
  return (
    <Input
      {...input}
      errorText={isLeft ? error : undefined}
      onBlur={(event) => {
        setLeft(true);
        onBlur?.(event);
      }}
    />
  );
}

interface CheckedInputProps extends Omit<FormInputProps, "error" | "value"> {
  readonly value: string;
  /** The field as the error names it: "fee" gives "Enter the fee". */
  readonly field: string;
}

/** Rupees: the ₹ prefix, the number pad, and the amount check naming the field. */
export function AmountInput({ field, required = false, value, ...input }: CheckedInputProps) {
  return (
    <FormInput
      prefix="₹"
      keyboardType="number-pad"
      required={required}
      value={value}
      error={amountError(value, field, required)}
      {...input}
    />
  );
}

interface CheckedDateProps extends Omit<DateInputProps, "errorText"> {
  /** The field as the error names it: "due date" gives "Enter the due date". */
  readonly field: string;
  /** The day has to be ahead: today in India or later (D-264). */
  readonly upcoming?: boolean | undefined;
}

/** A day, checked as a real one once the field is left; an `upcoming` one is offered from today on. */
export function FormDateInput({
  field,
  required = false,
  upcoming = false,
  value,
  onBlur,
  ...input
}: CheckedDateProps) {
  const [isLeft, setLeft] = useState(false);
  const check = upcoming ? upcomingDateError : dateError;
  return (
    <DateInput
      {...input}
      required={required}
      value={value}
      earliest={upcoming ? indiaDay(new Date()) : undefined}
      errorText={isLeft ? check(value, field, required) : undefined}
      onBlur={(event) => {
        setLeft(true);
        onBlur?.(event);
      }}
    />
  );
}

interface ChoiceProps<T extends string> {
  readonly label: string;
  readonly options: ReadonlyArray<ChoiceOption<T>>;
  readonly selected: T | null;
  readonly onSelect: (value: T) => void;
  readonly disabled?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly testID?: string | undefined;
}

/**
 * The picker's label, as an Input's. A required choice draws an
 * asterisk for the eye and is named "…, required", so the asterisk is never read as "star".
 */
function ChoiceLabel({ label, required }: { readonly label: string; readonly required: boolean }) {
  const spoken = required ? { accessibilityLabel: `${label}, ${uiCopy.required}` } : {};
  return (
    <Text variant="label" tone="body" {...spoken}>
      {label}
      {required ? <Text aria-hidden>{" *"}</Text> : null}
    </Text>
  );
}

interface ChoiceChipsProps<T extends string> extends ChoiceProps<T> {
  /** The choices say what they are for by themselves, right under a heading: the label is only read out. */
  readonly isLabelHidden?: boolean | undefined;
}

/** One choice from a longer list as wrapping chips; screen readers hear which one is selected. */
export function ChoiceChips<T extends string>({
  label,
  options,
  selected,
  onSelect,
  disabled = false,
  required = false,
  isLabelHidden = false,
  testID,
}: ChoiceChipsProps<T>) {
  return (
    <Stack gap={2} testID={testID}>
      {isLabelHidden ? null : <ChoiceLabel label={label} required={required} />}
      <Row gap={2} wrap role="group" accessibilityLabel={isLabelHidden ? label : undefined}>
        {options.map((option) => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={option.value === selected}
            disabled={disabled}
            onPress={() => onSelect(option.value)}
          />
        ))}
      </Row>
    </Stack>
  );
}

interface ChoiceSegmentsProps<T extends string> extends ChoiceProps<T> {
  /** The track's fill, for a card its own would vanish into. */
  readonly className?: string | undefined;
}

/** Two or three choices as a segmented control; until one is picked, no segment is selected. */
export function ChoiceSegments<T extends string>({
  label,
  options,
  selected,
  onSelect,
  disabled = false,
  required = false,
  className,
  testID,
}: ChoiceSegmentsProps<T>) {
  const choose = (value: string): void => {
    const option = options.find((candidate) => candidate.value === value);
    if (option) onSelect(option.value);
  };
  return (
    <Stack gap={2}>
      <ChoiceLabel label={label} required={required} />
      <SegmentedControl
        accessibilityLabel={label}
        options={options.map((option) => ({ ...option, disabled }))}
        // An empty value matches no segment: nothing reads as chosen until the person picks one.
        value={selected ?? ""}
        onChange={choose}
        fullWidth
        className={className}
        testID={testID}
      />
    </Stack>
  );
}
