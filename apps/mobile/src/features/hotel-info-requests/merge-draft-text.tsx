import { useState } from "react";

import { Input } from "@ampm/ui";

export interface DraftTextProps {
  readonly label: string;
  readonly helpText: string;
  readonly stored: string;
  readonly disabled: boolean;
  readonly onSave: (text: string) => void;
  readonly testID: string;
  readonly multiline?: boolean;
}

/**
 * A text the review draft keeps, typed freely and saved when the field is left (and only if it changed).
 *
 *   <DraftText label="Web address" helpText="…" stored={slug} disabled={saving} onSave={save} testID="merge-slug" />
 */
export function DraftText(props: DraftTextProps) {
  const [text, setText] = useState(props.stored);
  const leave = (): void => {
    if (text.trim() !== props.stored.trim()) props.onSave(text);
  };
  return (
    <Input
      label={props.label}
      helpText={props.helpText}
      value={text}
      onChangeText={setText}
      onBlur={leave}
      disabled={props.disabled}
      multiline={props.multiline}
      testID={props.testID}
    />
  );
}
