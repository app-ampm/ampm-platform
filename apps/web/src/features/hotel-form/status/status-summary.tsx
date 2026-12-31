import type { HotelFormDraftRequest } from "@ampm/core";
import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { ANSWERS_HEADING_ID } from "../answers/answers-summary";
import { StatusRow } from "../overview-parts";
import { CORRECTION_HEADING_ID } from "./correction-form";
import { STATUS_COPY as COPY } from "./status-copy";
import { StatusSteps } from "./status-steps";
import { submittedLineOf, takesCorrections } from "./status.form";

const ACTION_STYLES = cn(
  linkStyles({ variant: "standalone" }),
  linkLabelStyles({ variant: "standalone", tone: "primary" }),
);

/** Down the page to asking for a correction, and to what was sent: the two things left to do here. */
function StatusActions() {
  return (
    <div className="flex flex-row flex-wrap gap-x-7">
      <a href={`#${CORRECTION_HEADING_ID}`} className={ACTION_STYLES}>
        {COPY.correctionLink}
      </a>
      <a href={`#${ANSWERS_HEADING_ID}`} className={ACTION_STYLES}>
        {COPY.answersLink}
      </a>
    </div>
  );
}

/** The request's status in words, and its reference. */
function StatusAndReference({ request }: { readonly request: HotelFormDraftRequest }) {
  return (
    <div className="flex flex-row flex-wrap items-center gap-x-7 gap-y-1.5">
      <StatusRow status={request.status} />
      <p className="flex flex-row flex-wrap items-center gap-x-2">
        <span className={textStyles({ variant: "bodySmall", tone: "body" })}>
          {COPY.referenceLabel}
        </span>
        <span className={cn(textStyles({ variant: "data", tone: "primary" }), "break-words")}>
          {request.reference}
        </span>
      </p>
    </div>
  );
}

/**
 * Where the request stands (HF-07; D-190 §5): its status in words and its reference; once sent, the steps
 * it goes through (who sent it and when first, the time alone for a person who withdrew their consent) and
 * the ways down to the correction and the answers. Sent back for changes, who sent it last and when on a
 * line of its own.
 *
 *   <StatusSummary request={draft.request} />
 */
export function StatusSummary({ request }: { readonly request: HotelFormDraftRequest }) {
  const isWaiting = takesCorrections(request.status);
  const submitted = submittedLineOf(request);
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <StatusAndReference request={request} />
      <StatusSteps request={request} />
      {isWaiting ? <StatusActions /> : null}
      {!isWaiting && submitted ? <p className={textStyles({ tone: "body" })}>{submitted}</p> : null}
    </div>
  );
}
