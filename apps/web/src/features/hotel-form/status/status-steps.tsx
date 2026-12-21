import type { HotelFormDraftRequest } from "@ampm/core";
import { cn, textStyles, variants } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { formCardStyles } from "../form-card.styles";
import { STATUS_COPY } from "./status-copy";
import { submittedLineOf } from "./status.form";

const COPY = STATUS_COPY.steps;

type StepState = "done" | "now" | "later";

interface Step {
  readonly title: string;
  readonly detail?: string | null;
  readonly state: StepState;
}

/** The disc before a step: done deep peacock, now gold, later one step in (Hotel-5-Status). */
const discStyles = variants("flex size-11 shrink-0 items-center justify-center rounded-full", {
  variants: {
    state: {
      done: "bg-highlight-deep text-highlight-deep-ink",
      now: "bg-brand text-brand-ink",
      later: "bg-surface-inset text-primary",
    },
  },
});

const STEP_ICON: Readonly<Record<StepState, SiteIconName>> = {
  done: "check",
  now: "clock",
  later: "circle",
};

/**
 * Where the request has got to, a step at a time: only what its own status says. Nothing for a request
 * not sent, or sent back for changes: the person has something to do then, not to wait for.
 */
function stepsOf(request: HotelFormDraftRequest): readonly Step[] {
  const sent: Step = { title: COPY.sent, detail: submittedLineOf(request), state: "done" };
  switch (request.status) {
    case "submitted":
      return [
        sent,
        { title: COPY.next, detail: COPY.checkingDetail, state: "now" },
        { title: COPY.adding, state: "later" },
      ];
    case "in_review":
      return [
        sent,
        { title: COPY.checking, detail: COPY.checkingDetail, state: "now" },
        { title: COPY.adding, state: "later" },
      ];
    case "merged":
      return [sent, { title: COPY.checked, state: "done" }, { title: COPY.added, state: "done" }];
    default:
      return [];
  }
}

/** One step: its disc, its words, and its state said for a screen reader. */
function StepRow({ step }: { readonly step: Step }) {
  return (
    <li
      aria-current={step.state === "now" ? "step" : undefined}
      className="flex min-h-20 flex-row items-center gap-4 border-b-1.5 border-subtle py-3.5 last:border-b-0"
    >
      <span aria-hidden className={discStyles({ state: step.state })}>
        <SiteIcon name={STEP_ICON[step.state]} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className={cn(textStyles({ variant: "subheading", tone: "primary" }), "md:text-lg")}>
          {step.title}
          <span className="sr-only">{`, ${COPY.states[step.state]}`}</span>
        </p>
        {step.detail ? <p className={textStyles({ tone: "muted" })}>{step.detail}</p> : null}
      </div>
    </li>
  );
}

/**
 * Where a sent request has got to (Hotel-5-Status): sent, checked, added to AMPM's records.
 *
 *   <StatusSteps request={draft.request} />
 */
export function StatusSteps({ request }: { readonly request: HotelFormDraftRequest }) {
  const steps = stepsOf(request);
  if (steps.length === 0) return null;
  return (
    <ol aria-label={COPY.label} className={cn(formCardStyles, "py-1.5 md:py-2")}>
      {steps.map((step) => (
        <StepRow key={step.title} step={step} />
      ))}
    </ol>
  );
}
