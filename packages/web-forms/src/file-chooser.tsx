import { useRef } from "react";

import { buttonLabelStyles, buttonStyles, cn } from "@ampm/ui/styles";

export interface FileChooserProps {
  /** The button's id, for a page that puts focus back on it. */
  readonly id?: string | undefined;
  /** The words on the button ("Choose files", "Replace"). */
  readonly text: string;
  /** Its name for screen readers when the words alone are not enough ("Replace lobby.jpg"). */
  readonly label?: string | undefined;
  /** The file types the browser's picker offers (`.pdf,.pptx,application/pdf`); the API checks again. */
  readonly accept: string;
  readonly multiple?: boolean | undefined;
  /** What describes the button (the field's help, its error). */
  readonly describedBy?: string | undefined;
  readonly look?: "secondary" | "ghost" | undefined;
  /** The files chosen, in the order the browser gave them; nothing when the picker was cancelled. */
  readonly onChoose: (files: readonly File[]) => void;
}

/**
 * A pill button that opens the browser's file picker (peacock-night.md §6, the website's form fields):
 * the kit's secondary or ghost button at the 44px size, with the file input itself hidden, so the button
 * looks and is reached like every other. The input is emptied after each choice, so the same file can be
 * chosen again after a refusal.
 *
 *   <FileChooser text="Choose files" accept=".pdf,.pptx" multiple onChoose={(files) => send(files)} />
 */
export function FileChooser({
  id,
  text,
  label,
  accept,
  multiple = false,
  describedBy,
  look = "secondary",
  onChoose,
}: FileChooserProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        id={id}
        type="button"
        aria-label={label}
        aria-describedby={describedBy}
        onClick={() => input.current?.click()}
        className={cn(buttonStyles({ variant: look, size: "sm" }), "self-start")}
      >
        <span className={buttonLabelStyles({ variant: look, size: "sm" })}>{text}</span>
      </button>
      <input
        ref={input}
        type="file"
        tabIndex={-1}
        aria-hidden
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) onChoose(files);
        }}
      />
    </>
  );
}
