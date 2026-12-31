import { useState } from "react";
import { Pressable } from "react-native";

import { formatDay, isIsoDate, readDay } from "@ampm/core";

import { uiCopy } from "../../copy";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Button } from "../button";
import { Calendar, type CalendarProps } from "../calendar";
import { Icon } from "../icon";
import { Input, type InputProps } from "../input";
import { Stack } from "../layout";
import { Sheet } from "../sheet";

export interface DateInputProps
  extends
    Omit<InputProps, "value" | "onChangeText" | "onChange" | "trailing">,
    Pick<CalendarProps, "earliest" | "latest" | "opensAt" | "now"> {
  /** The day as YYYY-MM-DD, or what was typed while it is not a whole day yet. */
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** A date field types plainly: no keyboard turns "12 Feb 2027" into something else. */
const DATE_TYPING = { autoCapitalize: "none", autoCorrect: false, spellCheck: false } as const;

interface CalendarButtonProps {
  readonly label: string;
  /** Drawn on the field's own fill, or on the card itself where the field is a row of it. */
  readonly onField: boolean;
  readonly onPress: () => void;
  readonly testID: string | undefined;
}

function CalendarButton({ label, onField, onPress, testID }: CalendarButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${uiCopy.calendar.open}`}
      className={cn("h-touch w-touch items-center justify-center rounded-full", focusRingStyles)}
      testID={testID}
    >
      <Icon name="calendar" tone={onField ? "onField" : "accent"} />
    </Pressable>
  );
}

interface CalendarSheetProps extends CalendarProps {
  readonly title: string;
  readonly open: boolean;
  readonly onClose: () => void;
  /** Leaves the field empty again; not given for a day that is needed. */
  readonly onClear: (() => void) | undefined;
}

function CalendarSheet({ title, open, onClose, onClear, testID, ...calendar }: CalendarSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title} testID={testID}>
      <Stack gap={3}>
        <Calendar {...calendar} />
        {onClear ? (
          <Button variant="ghost" onPress={onClear}>
            {uiCopy.calendar.clear}
          </Button>
        ) : null}
      </Stack>
    </Sheet>
  );
}

/**
 * What the field shows and hands over: the words being typed stay as they are under the cursor, and the
 * value is the day they name once they name one.
 */
function useTypedDay({ value, onChange }: Pick<DateInputProps, "value" | "onChange">) {
  const [typed, setTyped] = useState<string | null>(null);
  const read = isIsoDate(value) ? formatDay(value, { day: "written" }) : value;
  return {
    shown: typed ?? read,
    type: (text: string): void => {
      setTyped(text);
      onChange(readDay(text) ?? text);
    },
    readBack: (): void => setTyped(null),
  };
}

/**
 * One day, chosen from a calendar or typed as anyone writes it ("12 Feb 2027", "12/2/2027"). The value
 * is YYYY-MM-DD once it is a whole day and what was typed until then, so the caller checks it with
 * `isIsoDate` and names the mistake. `earliest` and `latest` are the days its calendar offers; a day
 * typed outside them is the caller's to refuse. For a period over a list, use `DateRangeField`.
 *
 *   <DateInput label="First night" value={from} onChange={setFrom} errorText={errors.from} required />
 *   <DateInput label="Last night" value={to} onChange={setTo} earliest={from} opensAt={from} required />
 */
export function DateInput(props: DateInputProps) {
  const { value, onChange, onBlur, earliest, latest, opensAt, now, ...input } = props;
  const day = useTypedDay(props);
  const [isOpen, setIsOpen] = useState(false);
  const { label, look = "field", testID } = input;
  const change = useUnsavedField(value, onChange);
  const choose = (chosen: string): void => {
    day.readBack();
    change(chosen);
    setIsOpen(false);
  };
  const open = (
    <CalendarButton
      label={label}
      onField={look === "field"}
      onPress={() => setIsOpen(true)}
      testID={testID ? `${testID}-open` : undefined}
    />
  );
  const blur: InputProps["onBlur"] = (event) => {
    day.readBack();
    onBlur?.(event);
  };
  return (
    <>
      <Input
        placeholder={uiCopy.calendar.placeholder}
        {...DATE_TYPING}
        {...input}
        value={day.shown}
        onChangeText={day.type}
        onBlur={blur}
        trailing={input.disabled ? undefined : open}
      />
      <CalendarSheet
        {...{ value, latest, opensAt, now }}
        title={label}
        open={isOpen}
        onClose={() => setIsOpen(false)}
        onSelect={choose}
        onClear={value !== "" && !input.required ? () => choose("") : undefined}
        earliest={earliest && isIsoDate(earliest) ? earliest : undefined}
        testID={testID ? `${testID}-calendar` : undefined}
      />
    </>
  );
}
