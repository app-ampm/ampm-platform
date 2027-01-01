import { useState } from "react";

import { hotelFormStateOf, type HotelFormDraftRequest, type HotelFormDraftView } from "@ampm/core";
import { cn } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { AnswersSummary } from "../answers/answers-summary";
import { columnsStyles, mainColumnStyles, sideColumnStyles } from "../form-card.styles";
import { FormButton, FormNotice, QuietLine } from "../form-parts";
import { HOTEL_FORM_COPY } from "../hotel-form-copy";
import type { HotelFormSite } from "../hotel-form-provider";
import { HOTEL_FORM_ROUTES } from "../hotel-form-routes";
import { LoadingStep } from "../loading-step";
import { ReverifyPage, ReverifyPanel, reverifyOf, useFocusAfterPanel } from "../reverify-panel";
import { SignOutButton } from "../sign-out-button";
import { StepShell } from "../step-shell";
import { ConsentPanel } from "./consent-panel";
import { CorrectionForm } from "./correction-form";
import { greetingNameOf } from "./greeting-name";
import { STATUS_COPY as COPY } from "./status-copy";
import { StatusSummary } from "./status-summary";
import { hasBeenSubmitted, takesCorrections } from "./status.form";

/** The status page's heading: where focus goes back to once a new code was entered in place. */
export const STATUS_HEADING_ID = "hf-status-heading";

const NOTHING_TO_GO_BACK_TO: readonly string[] = [];

export interface StatusScreenProps {
  readonly site: HotelFormSite;
  /** The person asked for their details to be removed and was signed out: the page says so. */
  readonly onRemoved: () => void;
}

/**
 * The way back to the overview (when the heading's action does not already lead there), and Sign out, which asks first
 * while a section has changes not saved yet (its question on a line of its own).
 */
function StatusFooter({ site, draft }: StatusScreenProps & { readonly draft: HotelFormDraftView }) {
  return (
    <div className="flex flex-row flex-wrap items-center gap-3">
      {hotelFormStateOf(draft.request.status) === "ready" ? null : (
        <ButtonLink href={HOTEL_FORM_ROUTES.overview} variant="secondary" size="sm" wraps>
          {COPY.back}
        </ButtonLink>
      )}
      <SignOutButton flow={site.flow} sections={site.sections} />
    </div>
  );
}

/** The page's heading: a person whose form was just sent is thanked by name. */
function titleOf(request: HotelFormDraftRequest, fullName: string | undefined): string {
  if (request.status !== "submitted" || fullName === undefined)
    return COPY.status[request.status].title;
  return COPY.thanks(greetingNameOf(fullName));
}

/**
 * Under the heading: while the form takes answers (never sent, or AMPM asked for changes) the page's one
 * gold action, back to the overview to update them; once it is with AMPM, nothing.
 */
function UnderHeading({ request }: { readonly request: HotelFormDraftRequest }) {
  if (hotelFormStateOf(request.status) !== "ready") return null;
  return (
    <ButtonLink
      href={HOTEL_FORM_ROUTES.overview}
      size="lg"
      className="mt-4 self-stretch md:self-start"
    >
      {COPY.update}
    </ButtonLink>
  );
}

/** HF-07 once its draft is read: everything below the in-place new code, when one is asked for. */
function Status({
  site,
  draft,
  onRemoved,
}: StatusScreenProps & { readonly draft: HotelFormDraftView }) {
  const { flow, siteKey } = site;
  const identity = reverifyOf(flow);
  // Words a refused submit carried here (an earlier submit), read once as the page opens.
  const [carried] = useState(() => site.carriedNotice(HOTEL_FORM_ROUTES.status));
  const { request } = draft;
  useFocusAfterPanel(identity !== null, NOTHING_TO_GO_BACK_TO, STATUS_HEADING_ID);
  return (
    <StepShell
      headingId={STATUS_HEADING_ID}
      title={titleOf(request, flow.me.data?.person.fullName)}
      lead={COPY.status[request.status].body}
      under={<UnderHeading request={request} />}
      layout="page"
    >
      {identity ? <ReverifyPanel flow={flow} identity={identity} siteKey={siteKey} /> : null}
      {carried ? (
        <FormNotice notice={{ message: carried, retryAt: null, isReload: false }} />
      ) : null}
      <div className={columnsStyles}>
        <div className={mainColumnStyles}>
          <StatusSummary request={request} />
          <AnswersSummary draft={draft} canEdit={false} />
        </div>
        <div className={cn(sideColumnStyles, "gap-9")}>
          {takesCorrections(request.status) ? <CorrectionForm site={site} /> : null}
          {hasBeenSubmitted(request) ? (
            <ConsentPanel site={site} onRemoved={onRemoved} />
          ) : (
            <QuietLine>{COPY.afterSubmit}</QuietLine>
          )}
          <StatusFooter site={site} draft={draft} onRemoved={onRemoved} />
        </div>
      </div>
    </StepShell>
  );
}

/**
 * HF-07, where the request stands (D-190 §5; plan §4.4, §8 and §9.3), once signed in: the
 * status in plain words, the reference, who sent it and when, the answers read-only, "Request a correction" while
 * the answers can't be edited, and, once submitted, withdrawing 7.5 or removing your details. While the
 * draft loads, skeleton; when it could not load, why, with Try again; a refused session asks for a new
 * code in place (the page itself when there is nothing yet to keep).
 *
 *   <StatusScreen site={site} onRemoved={() => setIsRemoved(true)} />
 */
export function StatusScreen({ site, onRemoved }: StatusScreenProps) {
  const { flow, siteKey } = site;
  const identity = reverifyOf(flow);
  const draft = flow.draft.data;
  if (draft !== undefined) return <Status site={site} draft={draft} onRemoved={onRemoved} />;
  if (identity) return <ReverifyPage flow={flow} identity={identity} siteKey={siteKey} />;
  if (flow.draft.error)
    return (
      <StepShell headingId={STATUS_HEADING_ID} title={COPY.failed}>
        <FormNotice notice={{ message: flow.draft.error, retryAt: null, isReload: false }} />
        <FormButton onClick={flow.draft.retry}>{HOTEL_FORM_COPY.errors.retry}</FormButton>
      </StepShell>
    );
  return <LoadingStep label={COPY.loading} />;
}
