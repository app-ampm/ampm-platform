import type { HotelFormDraftRequest } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { ruledListStyles } from "../form-card.styles";
import { StateWords, type StateLook } from "../state-words";
import { STATUS_COPY } from "./status-copy";
import { submittedLineOf } from "./status.form";

const COPY = STATUS_COPY.steps;

type StepState = "done" | "now" | "later";

interface Step {
  readonly title: string;
  readonly detail?: string | null;
  readonly state: StepState;
}

/** Done carries a gold tick; what AMPM does now or later is only said. */
const STEP_LOOK: Readonly<Record<StepState, StateLook>> = {
  done: "done",
  now: "quiet",
  later: "quiet",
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

/** One step under a rule: its words, and how far it has got. */
function StepRow({ step }: { readonly step: Step }) {
  return (
    <li
      aria-current={step.state === "now" ? "step" : undefined}
      className="flex min-h-16 flex-row items-center gap-4 border-t border-subtle py-3 md:min-h-17"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p
          className={textStyles({
            variant: "subheading",
            tone: step.state === "later" ? "body" : "primary",
          })}
        >
          {step.title}
          <span className="sr-only">{`, ${COPY.states[step.state]}`}</span>
        </p>
        {step.detail ? (
          <p className={textStyles({ variant: "bodySmall", tone: "body" })}>{step.detail}</p>
        ) : null}
      </div>
      <span aria-hidden className="flex shrink-0">
        <StateWords look={STEP_LOOK[step.state]}>{COPY.states[step.state]}</StateWords>
      </span>
    </li>
  );
}

/**
 * Where a sent request has got to, as ruled rows: sent, checked, added to AMPM's records.
 *
 *   <StatusSteps request={draft.request} />
 */
export function StatusSteps({ request }: { readonly request: HotelFormDraftRequest }) {
  const steps = stepsOf(request);
  if (steps.length === 0) return null;
  return (
    <ol aria-label={COPY.label} className={ruledListStyles}>
      {steps.map((step) => (
        <StepRow key={step.title} step={step} />
      ))}
    </ol>
  );
}
