import {
  buttonLabelStyles,
  buttonStyles,
  chipInk,
  chipStyles,
  chipTextStyles,
  cn,
  fieldErrorStyles,
  flatTintStyles,
  progressFillStyles,
  progressTrackStyles,
  textStyles,
  type OutlineName,
  type StatusTone,
} from "@ampm/ui/styles";

import { FileChooser } from "./file-chooser";
import { useIsReadOnly } from "./read-only";
import { SiteIcon } from "./site-icon";
import { TextField } from "./text-field";

/**
 * Where a file stands, as its chip shows it: made ready in the browser (a photo downscaled), its bytes
 * going, checked by the server (the content checks and the scan), waiting to try again (a busy server),
 * kept, refused (with its reason), or registered and never finished (it holds its place for a while).
 */
export type FileItemState =
  "preparing" | "sending" | "checking" | "waiting" | "kept" | "refused" | "unfinished";

/**
 * The chip each state wears: the word carries the meaning, the colour and the icon underline it.
 */
export const FILE_ITEM_TONE: Readonly<Record<FileItemState, StatusTone>> = {
  preparing: "info",
  sending: "info",
  checking: "info",
  waiting: "warning",
  kept: "success",
  refused: "danger",
  unfinished: "neutral",
};

/** The icon in each state's chip; a file on its way has only its words. */
const FILE_ITEM_ICON: Readonly<Partial<Record<FileItemState, OutlineName>>> = {
  waiting: "clock",
  kept: "check",
  refused: "alert-triangle",
  unfinished: "history",
};

/** A press on one file: a plain action (Remove, Try again), or a new file in its place (Replace). */
export type FileItemAction =
  | {
      readonly key: string;
      readonly text: string;
      readonly label: string;
      readonly onPress: () => void;
    }
  | {
      readonly key: string;
      readonly text: string;
      readonly label: string;
      readonly accept: string;
      readonly onChoose: (file: File) => void;
    };

/** A kept photo's caption, saved by the page when the person leaves the field. */
export interface FileItemCaption {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
  readonly maxLength: number;
  readonly error?: string | undefined;
}

/** One file as the page shows it; every word is the page's. */
export interface FileItemView {
  readonly key: string;
  readonly name: string;
  /** Its size and type, as the page words them ("2.4 MB, PDF"), or who sent it. */
  readonly detail: string;
  readonly state: FileItemState;
  /** The chip's words ("Sending 42%", "Kept", "Not accepted"). */
  readonly stateText: string;
  /** While sending: how much has gone, 0 to 1. */
  readonly progress?: number | null | undefined;
  /** Why it was refused, or what happens next; the alert colour for a refusal. */
  readonly message?: string | null | undefined;
  /** A kept photo's picture (signed, 15 minutes) or the browser's own preview while it is sent. */
  readonly thumbnailUrl?: string | null | undefined;
  readonly caption?: FileItemCaption | null | undefined;
  readonly actions: readonly FileItemAction[];
}

/** The photo's picture, or nothing; its alternative text is its caption, else its name. */
function Thumbnail({ item }: { readonly item: FileItemView }) {
  if (!item.thumbnailUrl) return null;
  return (
    <img
      src={item.thumbnailUrl}
      alt={item.caption?.value.trim() || item.name}
      loading="lazy"
      className="aspect-video w-full rounded-sm object-cover"
    />
  );
}

/** The state's chip: its icon and its words. */
function StateChip({ item }: { readonly item: FileItemView }) {
  const tone = FILE_ITEM_TONE[item.state];
  const icon = FILE_ITEM_ICON[item.state];
  return (
    <span className={cn(chipStyles({ tone, size: "sm" }), "shrink-0 self-start")}>
      {icon ? <SiteIcon name={icon} className={cn("size-3.5", chipInk[tone])} /> : null}
      <span className={chipTextStyles({ tone })}>{item.stateText}</span>
    </span>
  );
}

/** How much has been sent, as a bar a screen reader reads as a percentage. */
function SendProgress({ item }: { readonly item: FileItemView }) {
  if (item.state !== "sending" || item.progress == null) return null;
  const percent = Math.round(Math.min(Math.max(item.progress, 0), 1) * 100);
  return (
    <div
      role="progressbar"
      aria-label={item.stateText}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={progressTrackStyles({ size: "sm" })}
    >
      <div className={progressFillStyles({ tone: "highlight" })} style={{ width: `${percent}%` }} />
    </div>
  );
}

/** The file's presses; none while the form is read-only. */
function ItemActions({ actions }: { readonly actions: readonly FileItemAction[] }) {
  const isReadOnly = useIsReadOnly();
  if (isReadOnly || actions.length === 0) return null;
  return (
    <div className="flex flex-row flex-wrap gap-2">
      {actions.map((action) =>
        "onChoose" in action ? (
          <FileChooser
            key={action.key}
            text={action.text}
            label={action.label}
            accept={action.accept}
            look="ghost"
            onChoose={(files) => {
              const [file] = files;
              if (file) action.onChoose(file);
            }}
          />
        ) : (
          <button
            key={action.key}
            type="button"
            aria-label={action.label}
            onClick={action.onPress}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            <span className={buttonLabelStyles({ variant: "ghost", size: "sm" })}>
              {action.text}
            </span>
          </button>
        ),
      )}
    </div>
  );
}

/**
 * One file of an upload field (D-197): a row one step in from its card
 * (radius 16) with a photo's picture, the file's name and detail, its state as a chip, a bar while its
 * bytes go, the reason it was refused in the alert colour, a kept photo's caption, and its presses. Presentational:
 * the page decides the state, the words and what each press does.
 *
 *   <FileItem item={{ key, name: "menu.pdf", detail: "1.2 MB, PDF", state: "kept", stateText: "Kept",
 *     actions: [{ key: "remove", text: "Remove", label: "Remove menu.pdf", onPress: remove }] }} />
 */
export function FileItem({ item }: { readonly item: FileItemView }) {
  const isRefused = item.state === "refused";
  return (
    <li className={cn(flatTintStyles, "flex min-w-0 flex-col gap-2.5 rounded p-3.5")}>
      <Thumbnail item={item} />
      <div className="flex min-w-0 flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className={cn(textStyles({ variant: "label", tone: "primary" }), "break-words")}>
            {item.name}
          </p>
          <p className={textStyles({ variant: "caption", tone: "muted" })}>{item.detail}</p>
        </div>
        <StateChip item={item} />
      </div>
      <SendProgress item={item} />
      {item.message ? (
        <p
          className={
            isRefused ? fieldErrorStyles : textStyles({ variant: "bodySmall", tone: "body" })
          }
        >
          {item.message}
        </p>
      ) : null}
      {item.caption ? (
        <TextField
          id={item.caption.id}
          label={item.caption.label}
          value={item.caption.value}
          maxLength={item.caption.maxLength}
          error={item.caption.error}
          onChange={(event) => item.caption?.onChange(event.target.value)}
          onBlur={item.caption.onBlur}
        />
      ) : null}
      <ItemActions actions={item.actions} />
    </li>
  );
}
