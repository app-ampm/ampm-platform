import { formatCountdown, type HotelFormSectionKey } from "@ampm/core";
import { buttonLabelStyles, buttonStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { SECTIONS_COPY } from "../sections-copy";
import { useCountdown } from "@/components/form/use-countdown";
import type { SaveState } from "./section-autosave";

const COPY = SECTIONS_COPY.save;

/** The save line's id. */
export const SAVE_LINE_ID = "hf-save-line";

export interface SaveLineProps {
  readonly save: SaveState<HotelFormSectionKey>;
  readonly problem: string | null;
  readonly hasMarked: boolean;
  readonly onRetry: () => void;
}

/** The save line's words: Saved, Saving… or Not saved and why; nothing to say gives the idle line. */
function saveWords({ save, problem, hasMarked }: SaveLineProps, left: number): string {
  if (problem !== null) return `${COPY.notSaved} ${problem}`;
  switch (save.kind) {
    case "saving":
      return COPY.saving;
    case "saved":
      return hasMarked ? COPY.fixMarked : COPY.saved;
    case "failed":
      return `${COPY.notSaved} ${save.message}`;
    case "waiting":
      return `${COPY.notSaved} ${save.message} ${COPY.retryIn(formatCountdown(left))}`;
    case "session":
      return COPY.session;
    case "conflict":
    case "locked":
      return COPY.held;
    case "idle":
      return COPY.idle;
  }
}

/**
 * Whether what was typed is not at AMPM yet and may not get there by itself: then the line stays in sight.
 *
 *   isNotSaved({ save: { kind: "saved" }, problem: null }) // false
 */
export function isNotSaved({ save, problem }: Pick<SaveLineProps, "save" | "problem">): boolean {
  if (problem !== null) return true;
  return ["failed", "waiting", "session", "conflict", "locked"].includes(save.kind);
}

type SaveLook = "plain" | "done" | "todo" | "failed";

/** How the words look: a tick once saved, an alert when they need the person, nothing while it is on its way. */
function saveLook({ save, problem, hasMarked }: SaveLineProps): SaveLook {
  if (problem !== null) return "failed";
  switch (save.kind) {
    case "saved":
      return hasMarked ? "todo" : "done";
    case "idle":
    case "saving":
    case "waiting":
      return "plain";
    default:
      return "failed";
  }
}

const ICON: Readonly<Record<SaveLook, SiteIconName | null>> = {
  plain: null,
  done: "check",
  todo: "alert-circle",
  failed: "alert-circle",
};

/**
 * "Saved", "Saving…" or "Not saved" and why (D-190 §5) in a polite live region, so a
 * screen reader hears each change without losing its place; Retry beside a failure, and a 429's wait
 * counted down.
 *
 *   <SaveLine save={editor.save} problem={editor.problem} hasMarked={editor.hasMarked} onRetry={editor.retry} />
 */
export function SaveLine(props: SaveLineProps) {
  const { save, problem, onRetry } = props;
  const left = useCountdown(save.kind === "waiting" ? save.retryAt : null);
  const canRetry = problem === null && save.kind === "failed";
  const look = saveLook(props);
  const icon = ICON[look];
  return (
    <div className="flex min-h-touch min-w-0 flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
      {icon ? (
        <SiteIcon name={icon} className={look === "failed" ? "text-alert" : "text-accent"} />
      ) : null}
      <p
        id={SAVE_LINE_ID}
        role="status"
        aria-live="polite"
        className={cn(
          textStyles({ variant: "label", tone: look === "plain" ? "body" : "primary" }),
          "min-w-0 flex-1",
        )}
      >
        {saveWords(props, left)}
      </p>
      {canRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <span className={buttonLabelStyles({ variant: "secondary", size: "sm" })}>
            {COPY.retry}
          </span>
        </button>
      ) : null}
    </div>
  );
}
