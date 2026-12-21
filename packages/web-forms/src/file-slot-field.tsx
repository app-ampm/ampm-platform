import { cn, fieldHelpStyles, fieldLabelStyles, textStyles } from "@ampm/ui/styles";

import { FileChooser } from "./file-chooser";
import { FileItem, type FileItemView } from "./file-item";
import { FieldMessage } from "./field-message";
import { useIsReadOnly } from "./read-only";

export interface FileSlotFieldProps {
  /** The field's id: its chooser is `<id>-choose`, its help `<id>-help`, its error `<id>-error`. */
  readonly id: string;
  readonly legend: string;
  /** What it takes, in the page's words ("PDF or PowerPoint, up to 25 MB each; 2 files"). */
  readonly help?: string | undefined;
  readonly items: readonly FileItemView[];
  /** The types the picker offers; the API decides by the bytes. */
  readonly accept: string;
  readonly multiple?: boolean | undefined;
  readonly chooseText: string;
  /** Whether another file fits; the chooser gives way to `capText` when not. */
  readonly canAdd: boolean;
  readonly capText: string;
  readonly emptyText?: string | undefined;
  /** A list of photos (pictures in a grid from 768 wide) or of documents (one column). */
  readonly look?: "documents" | "photos" | undefined;
  /** Said politely as files are kept, refused or removed. */
  readonly announcement?: string | undefined;
  /** A refusal of the choice itself (too many files, a type it does not take), in the alert colour. */
  readonly error?: string | undefined;
  readonly onChoose: (files: readonly File[]) => void;
  readonly className?: string | undefined;
}

/** Under the files: the chooser while another fits, else why not; nothing while read-only. */
function SlotFooter(props: FileSlotFieldProps) {
  const isReadOnly = useIsReadOnly();
  if (isReadOnly) return null;
  if (!props.canAdd)
    return <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{props.capText}</p>;
  const describedBy = [
    props.help ? `${props.id}-help` : null,
    props.error ? `${props.id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <FileChooser
      id={`${props.id}-choose`}
      text={props.chooseText}
      label={`${props.chooseText}: ${props.legend}`}
      accept={props.accept}
      multiple={props.multiple}
      icon={props.look === "photos" ? "image" : "upload"}
      describedBy={describedBy || undefined}
      onChoose={props.onChoose}
    />
  );
}

/**
 * An upload field of the website's forms (D-197; Hotel-3-Section): a fieldset
 * named by its legend, what it takes, its files (each a {@link FileItem}: documents in one column, photos
 * in a grid of two from 768 wide and three from 1024), then the chooser, which gives way to a quiet line
 * at the cap. Presentational: the page sends the files chosen, words every state and decides each press;
 * a polite region says what the page announces. Read-only (ReadOnlyFields), it lists the files only.
 *
 *   <FileSlotField id="hf-menus" legend="Food menu" help="PDF, Excel or a photo; up to 3 files"
 *     items={items} accept=".pdf,.xlsx,.xls,.jpg,.png" multiple chooseText="Choose files"
 *     canAdd={items.length < 3} capText="This field holds 3 files." onChoose={send} />
 */
export function FileSlotField(props: FileSlotFieldProps) {
  const { id, legend, help, items, emptyText, look = "documents", announcement, error } = props;
  return (
    <fieldset id={id} className={cn("flex min-w-0 flex-col gap-3", props.className)}>
      <legend className={cn(fieldLabelStyles, "float-left w-full")}>{legend}</legend>
      <div className="clear-both flex flex-col gap-3">
        {help ? (
          <p id={`${id}-help`} className={fieldHelpStyles}>
            {help}
          </p>
        ) : null}
        {items.length === 0 && emptyText ? (
          <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{emptyText}</p>
        ) : null}
        {items.length > 0 ? (
          <ul
            aria-label={legend}
            className={cn(
              "grid min-w-0 grid-cols-1 gap-3",
              look === "photos" && "md:grid-cols-2 lg:grid-cols-3",
            )}
          >
            {items.map((item) => (
              <FileItem key={item.key} item={item} />
            ))}
          </ul>
        ) : null}
        <SlotFooter {...props} />
        <FieldMessage id={id} error={error} />
        <p aria-live="polite" className="sr-only">
          {announcement ?? ""}
        </p>
      </div>
    </fieldset>
  );
}
