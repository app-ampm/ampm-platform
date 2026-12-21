import { useState } from "react";

import { formatDay, isIsoDate } from "@ampm/core";

import { Input, type InputProps } from "../input";

export interface DateInputProps extends Omit<InputProps, "value" | "onChangeText" | "onChange"> {
  /** What was typed: a day as YYYY-MM-DD once it is complete. */
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** A date field types plainly: no keyboard turns "2027-02-12" into something else. */
const DATE_TYPING = { autoCapitalize: "none", autoCorrect: false, spellCheck: false } as const;

/**
 * One day, typed as 2027-02-12 and read back as "12 Feb 2027" once the field is left. The value stays
 * what was typed, so the caller checks it and names the mistake; `isIsoDate` says when it is a real day.
 * For a period over a list, use `DateRangeField`.
 *
 *   <DateInput label="First night" value={from} onChange={setFrom} errorText={errors.from} required />
 */
export function DateInput({
  value,
  onChange,
  onFocus,
  onBlur,
  placeholder = "2027-02-12",
  ...input
}: DateInputProps) {
  const [isTyping, setIsTyping] = useState(false);
  const isRead = !isTyping && isIsoDate(value);
  return (
    <Input
      {...DATE_TYPING}
      {...input}
      placeholder={placeholder}
      value={isRead ? formatDay(value, { day: "written" }) : value}
      onChangeText={onChange}
      onFocus={(event) => {
        setIsTyping(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsTyping(false);
        onBlur?.(event);
      }}
    />
  );
}
