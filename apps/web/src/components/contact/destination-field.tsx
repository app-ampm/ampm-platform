"use client";

import { useState } from "react";

import { cn } from "@ampm/ui/styles";
import { ChoiceSegments, TextField, type ChoiceOption } from "@ampm/web-forms";

import { fullRowStyles } from "./contact.styles";
import { ENQUIRY_COPY as COPY } from "./enquiry-copy";

/** The pill that opens a box to type in; no destination can have this name. */
const ELSEWHERE = "elsewhere:";

export interface DestinationFieldProps {
  /** The public destinations' names, in order; with none the field is a plain text box. */
  readonly names: readonly string[];
  readonly id: string;
  /** The place chosen or typed, or "" for "Not sure yet". */
  readonly value: string;
  readonly onChange: (event: { target: { value: string } }) => void;
  readonly error?: string | undefined;
}

function optionsOf(names: readonly string[]): readonly ChoiceOption[] {
  return [
    ...names.map((name) => ({ value: name, label: name })),
    { value: "", label: COPY.notSure },
    { value: ELSEWHERE, label: COPY.elsewhere },
  ];
}

/**
 * Where the wedding might be: a pill for every destination the team marks public (D-241), "Not sure
 * yet", which sends none and is chosen until the visitor picks one, and "Somewhere else", which opens a
 * text box. A place written in by a link that is not on the list opens the box with it.
 */
export function DestinationField({ names, ...text }: DestinationFieldProps) {
  const { value, onChange } = text;
  const [isElsewhere, setIsElsewhere] = useState(value !== "" && !names.includes(value));
  if (names.length === 0)
    return <TextField {...text} label={COPY.destination} className={fullRowStyles} />;
  const onPick = (event: { target: { value: string } }) => {
    const picked = event.target.value;
    setIsElsewhere(picked === ELSEWHERE);
    onChange({ target: { value: picked === ELSEWHERE ? "" : picked } });
  };
  return (
    <div className={cn("flex min-w-0 flex-col gap-4", fullRowStyles)}>
      <ChoiceSegments
        name="destination"
        legend={COPY.destination}
        look="outline"
        options={optionsOf(names)}
        value={isElsewhere ? ELSEWHERE : value}
        onChange={onPick}
      />
      {isElsewhere ? <TextField {...text} label={COPY.elsewhereLabel} /> : null}
    </div>
  );
}
