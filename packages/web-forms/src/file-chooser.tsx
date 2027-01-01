import { useRef, type ChangeEvent, type Ref } from "react";

import { buttonLabelStyles, buttonStyles, cn } from "@ampm/ui/styles";

import { SiteIcon, type SiteIconName } from "./site-icon";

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
  /** A file is missing or was refused: the keyboard goes here after a send (`useFocusFirstError`). */
  readonly isInvalid?: boolean | undefined;
  /** secondary (default) or ghost, or link: quiet underlined words beside a file. */
  readonly look?: "secondary" | "ghost" | "link" | undefined;
  /** As wide as the box it stands in, and 48 tall (ARsvpId); as wide as its words and 44 without. */
  readonly isWide?: boolean | undefined;
  /** An outline before the words ("image" for photos, "upload" for documents). */
  readonly icon?: SiteIconName | undefined;
  /** The files chosen, in the order the browser gave them; nothing when the picker was cancelled. */
  readonly onChoose: (files: readonly File[]) => void;
}

/** Hands over the files just chosen, and empties the input so the same file can be chosen again after a refusal. */
function chosen(onChoose: FileChooserProps["onChoose"]) {
  return ({ target }: ChangeEvent<HTMLInputElement>) => {
    const files = [...(target.files ?? [])];
    target.value = "";
    if (files.length > 0) onChoose(files);
  };
}

/** The browser's own file input, out of sight: the button opens it. */
function HiddenInput({
  inputRef,
  accept,
  multiple,
  onChoose,
}: Pick<FileChooserProps, "accept" | "multiple" | "onChoose"> & {
  readonly inputRef: Ref<HTMLInputElement>;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      tabIndex={-1}
      aria-hidden
      hidden
      accept={accept}
      multiple={multiple}
      onChange={chosen(onChoose)}
    />
  );
}

/**
 * A pill button that opens the browser's file picker (AHotelForm's files): the kit's secondary, ghost or link button
 * at the 44px size, with the file input itself hidden, so the button looks and is reached like every other.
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
  isInvalid = false,
  look = "secondary",
  isWide = false,
  icon,
  onChoose,
}: FileChooserProps) {
  const input = useRef<HTMLInputElement>(null);
  const size = isWide ? "md" : "sm";
  const words = buttonLabelStyles({ variant: look, size });
  return (
    <>
      <button
        id={id}
        type="button"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        onClick={() => input.current?.click()}
        className={buttonStyles({ variant: look, size, fullWidth: isWide })}
      >
        {icon ? <SiteIcon name={icon} className={cn(words, "size-4")} /> : null}
        <span className={words}>{text}</span>
      </button>
      <HiddenInput inputRef={input} {...{ accept, multiple, onChoose }} />
    </>
  );
}
