import type { HotelFormDraftRequest } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { ANSWERS_HEADING_ID } from "../answers/answers-summary";
import { StatusRow } from "../overview-parts";
import { CORRECTION_HEADING_ID } from "./correction-form";
import { STATUS_COPY as COPY } from "./status-copy";
import { StatusSteps } from "./status-steps";
import { submittedLineOf, takesCorrections } from "./status.form";

/** Down the page to what was sent, and to asking for a correction: the two things left to do here. */
function StatusActions() {
  return (
    <div className="flex flex-row flex-wrap gap-3">
      <ButtonLink href={`#${CORRECTION_HEADING_ID}`} variant="ink">
        {COPY.correctionLink}
      </ButtonLink>
      <ButtonLink href={`#${ANSWERS_HEADING_ID}`} variant="secondary">
        {COPY.answersLink}
      </ButtonLink>
    </div>
  );
}

/**
 * Where the request stands (HF-07; D-190 §5; Hotel-5-Status): its status as a pill with the word and its
 * reference; once sent, the steps it goes through (who sent it and when first, the time alone for a
 * person who withdrew their consent) and the ways down to the correction and the answers. Sent back for
 * changes, who sent it last and when on a line of its own.
 *
 *   <StatusSummary request={draft.request} />
 */
export function StatusSummary({ request }: { readonly request: HotelFormDraftRequest }) {
  const isWaiting = takesCorrections(request.status);
  const submitted = submittedLineOf(request);
  return (
    <div className="flex flex-col gap-4.5">
      <StatusRow status={request.status}>
        <p className="flex flex-row flex-wrap items-baseline gap-x-2">
          <span className={textStyles({ variant: "label", tone: "muted" })}>
            {COPY.referenceLabel}
          </span>
          <span className={cn(textStyles({ variant: "data", tone: "primary" }), "break-words")}>
            {request.reference}
          </span>
        </p>
      </StatusRow>
      <StatusSteps request={request} />
      {isWaiting ? <StatusActions /> : null}
      {!isWaiting && submitted ? <p className={textStyles({ tone: "body" })}>{submitted}</p> : null}
    </div>
  );
}
