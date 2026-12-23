import { buttonLabelStyles, buttonStyles, calloutStyles, cn, textStyles } from "@ampm/ui/styles";

import type { BotCheck, BotCheckStatus } from "./bot-check";

/** The words of a bot check: one line for each state it can be in, and the retry. */
export type BotCheckCopy = Readonly<Record<BotCheckStatus, string>> & { readonly retry: string };

export interface BotCheckFieldProps {
  /** The widget container's id; the status line is `botCheckStatusId(id)`. */
  readonly id: string;
  /** The form's words for the check (the enquiry's mention sending, the hotel form's the code). */
  readonly copy: BotCheckCopy;
  readonly check: BotCheck;
  /** The widget's container, from `useBotCheck`; Turnstile draws inside it, React leaves it empty. */
  readonly containerRef: (element: HTMLDivElement | null) => void;
  /** Runs the check again after it failed. */
  readonly onRetry: () => void;
}

/**
 * The id of the line saying where a check stands, which describes the action it guards
 * (`aria-describedby`), so a screen reader hears why the button waits.
 *
 * @example
 * botCheckStatusId("bot-check"); // "bot-check-status"
 */
export function botCheckStatusId(id: string): string {
  return `${id}-status`;
}

const NOTICE_STYLES = cn(
  calloutStyles({ look: "needs" }),
  textStyles({ variant: "bodySmall", tone: "primary" }),
);

/** The line in the widget's place, as tall as it was. */
const OWN_CHECK_STYLES = cn(
  textStyles({ variant: "bodySmall", tone: "muted" }),
  "flex min-h-16 items-center",
);

/**
 * The bot check above a form's action (PUB-06, HF-02): Turnstile's widget, which `useBotCheck` draws in
 * the container, and one line saying where the check stands, which describes the action. While the check
 * runs or has passed, the line is visually hidden and silent: the widget shows its own progress, and a
 * token's routine refresh (after each send, and every 300 seconds) is not worth announcing. A failure
 * replaces it with a notice that is announced at once (a new `role="alert"`), with a way to run the
 * check again unless the browser cannot run it at all. AMPM's own check (D-334) has no widget, so the
 * line itself is shown in its place. Until a failure the check keeps the widget's height, so nothing jumps.
 *
 *   <BotCheckField id="bot-check" copy={ENQUIRY_COPY.botCheck} check={botCheck.check}
 *     containerRef={botCheck.ref} onRetry={botCheck.reset} />
 */
export function BotCheckField({ id, copy, check, containerRef, onRetry }: BotCheckFieldProps) {
  const hasFailed = check.status === "failed" || check.status === "unsupported";
  const isOwn = "own" in check && check.own === true;
  const statusId = botCheckStatusId(id);
  return (
    <div className="flex flex-col gap-3">
      <div ref={containerRef} id={id} className={hasFailed || isOwn ? undefined : "min-h-16"} />
      {hasFailed ? (
        <p key="alert" id={statusId} role="alert" className={NOTICE_STYLES}>
          {copy[check.status]}
        </p>
      ) : (
        <p key="status" id={statusId} className={isOwn ? OWN_CHECK_STYLES : "sr-only"}>
          {copy[check.status]}
        </p>
      )}
      {check.status === "failed" ? (
        <button
          type="button"
          onClick={onRetry}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <span className={buttonLabelStyles({ variant: "secondary", size: "sm" })}>
            {copy.retry}
          </span>
        </button>
      ) : null}
    </div>
  );
}
