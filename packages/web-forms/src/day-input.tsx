"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";

/** The boxes a browser draws itself, with its own calendar or clock. */
export type DayInputType = "date" | "time" | "month";

export const isDayInputType = (type: string | undefined): type is DayInputType =>
  type === "date" || type === "time" || type === "month";

export interface DayInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  readonly type: DayInputType;
  /** What to do, for a browser that shows nothing in an empty box ("Choose a date"). */
  readonly hint: string;
}

/**
 * A day, a time or a month as the browser asks for it. Safari on an iPhone or iPad draws an empty one with nothing in
 * it, so there `hint` stands in the box until something is chosen (the website's `globals.css`); every other
 * browser shows its own "dd/mm/yyyy" and never this. The page may hold the value or leave it to the box.
 *
 *   <DayInput type="date" hint="Choose a date" id="from" value={from} onChange={…} className={fieldTextStyles()} />
 */
export function DayInput({ hint, value, onChange, ...input }: DayInputProps) {
  const box = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  // What a browser wrote back into the box after Back, which no change tells of.
  useEffect(() => setTyped(box.current?.value ?? ""), []);
  const isEmpty = (value ?? typed) === "";
  return (
    <input
      ref={box}
      {...input}
      {...(value === undefined ? {} : { value })}
      onChange={(event) => {
        setTyped(event.target.value);
        onChange?.(event);
      }}
      data-hint={isEmpty ? hint : undefined}
    />
  );
}
