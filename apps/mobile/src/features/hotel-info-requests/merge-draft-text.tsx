import { Input } from "@ampm/ui";

export interface DraftTextProps {
  readonly label: string;
  readonly helpText: string;
  /** The text the review draft holds. */
  readonly stored: string;
  /** What is typed over it and not saved yet, held by the page; undefined while nothing is. */
  readonly typed: string | undefined;
  readonly onType: (text: string) => void;
  readonly disabled: boolean;
  readonly onSave: (text: string) => void;
  readonly testID: string;
  readonly multiline?: boolean;
}

/**
 * A text the review draft keeps, typed freely and saved when the field is left (and only if it changed).
 *
 *   <DraftText label="Web address" helpText="…" stored={slug} typed={typing.slug} onType={type} disabled={saving}
 *     onSave={save} testID="merge-slug" />
 */
export function DraftText({ stored, typed, onType, onSave, multiline, ...field }: DraftTextProps) {
  const text = typed ?? stored;
  const isUnsaved = text.trim() !== stored.trim();
  return (
    <Input
      {...field}
      value={text}
      onChangeText={onType}
      onBlur={() => {
        if (isUnsaved) onSave(text);
      }}
      // Drawn again in the page's other arrangement while somebody types: they go on typing, and leaving it saves it.
      autoFocus={isUnsaved}
      multiline={multiline}
    />
  );
}
