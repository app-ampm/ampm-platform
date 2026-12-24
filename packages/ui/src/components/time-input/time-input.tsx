import { useState } from "react";

import { readTime } from "@ampm/core";

import { uiCopy } from "../../copy";
import { Input, type InputProps } from "../input";

export interface TimeInputProps extends Omit<InputProps, "value" | "onChangeText" | "onChange"> {
  /** The time on the 24-hour clock, "19:30", or what was typed while it is not a whole time yet. */
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** A phone's keyboard opens on its figures, with the letters of "pm" a key away. */
const TIME_TYPING = {
  keyboardType: "numbers-and-punctuation",
  autoCapitalize: "none",
  autoCorrect: false,
  spellCheck: false,
} as const;

/**
 * A time of day, typed as anyone writes it ("19:30", "7.30 pm", "1930") and read back on the 24-hour clock
 * once the field is left. The value is "19:30" once it is a whole time and what was typed until then, so the
 * caller checks it with `CLOCK_TIME` and names the mistake.
 *
 *   <TimeInput label="Starts" value={from} onChange={setFrom} errorText={errors.from} />
 */
export function TimeInput({ value, onChange, onBlur, ...input }: TimeInputProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const type = (text: string): void => {
    setTyped(text);
    onChange(readTime(text) ?? text);
  };
  const blur: InputProps["onBlur"] = (event) => {
    setTyped(null);
    onBlur?.(event);
  };
  return (
    <Input
      placeholder={uiCopy.time.placeholder}
      {...TIME_TYPING}
      {...input}
      value={typed ?? value}
      onChangeText={type}
      onBlur={blur}
    />
  );
}
