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

/** The icon beside the words: a tick once saved, a clock while it waits, a warning when it did not save. */
function saveIcon({ save, problem, hasMarked }: SaveLineProps): SiteIconName | null {
  if (problem !== null) return "alert-triangle";
  if (save.kind === "saved") return hasMarked ? "pencil" : "check";
  if (save.kind === "idle") return null;
  return save.kind === "saving" || save.kind === "waiting" ? "clock" : "alert-triangle";
}

/**
 * "Saved", "Saving…" or "Not saved" and why (D-190 §5; Hotel-3-Section) in a polite live region, so a
 * screen reader hears each change without losing its place; Retry beside a failure, and a 429's wait
 * counted down.
 *
 *   <SaveLine save={editor.save} problem={editor.problem} hasMarked={editor.hasMarked} onRetry={editor.retry} />
 */
export function SaveLine(props: SaveLineProps) {
  const { save, problem, onRetry } = props;
  const left = useCountdown(save.kind === "waiting" ? save.retryAt : null);
  const canRetry = problem === null && save.kind === "failed";
  const icon = saveIcon(props);
  const isWarning = icon === "alert-triangle";
  return (
    <div className="flex min-h-touch min-w-0 flex-row flex-wrap items-center gap-x-2.5 gap-y-1">
      {icon ? <SiteIcon name={icon} className={isWarning ? "text-alert" : "text-accent"} /> : null}
      <p
        id={SAVE_LINE_ID}
        role="status"
        aria-live="polite"
        className={cn(textStyles({ variant: "label", tone: "primary" }), "min-w-0 flex-1")}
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
