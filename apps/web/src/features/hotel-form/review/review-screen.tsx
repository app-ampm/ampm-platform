import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  HOTEL_FORM_SECTION_KEYS,
  HOTEL_FORM_SUBMIT_ACTION,
  hotelFormStateOf,
  type HotelFormDraftView,
} from "@ampm/core";
import { cn } from "@ampm/ui/styles";

import { useBotCheck, type BotCheckControl } from "@/components/bot-check/use-bot-check";
import { ButtonLink } from "@/components/site/button-link";

import { ANSWERS_HEADING_ID, AnswersSummary } from "../answers/answers-summary";
import { columnsStyles, mainColumnStyles, sideColumnStyles } from "../form-card.styles";
import { FormButton, FormNotice } from "../form-parts";
import { HOTEL_FORM_COPY } from "../hotel-form-copy";
import type { HotelFormSite } from "../hotel-form-provider";
import { HOTEL_FORM_ROUTES } from "../hotel-form-routes";
import { LoadingStep } from "../loading-step";
import { ReverifyPage, ReverifyPanel, reverifyOf, useFocusAfterPanel } from "../reverify-panel";
import { useHeldStatuses } from "../sections/use-held-sections";
import { StepShell } from "../step-shell";
import { MissingPanel } from "./missing-panel";
import { REVIEW_COPY as COPY } from "./review-copy";
import { ReviewDeclarations, SUBMIT_ID } from "./review-declarations";
import { ChangedNotice, ColleagueWarning } from "./review-notices";
import { colleagueSavesOf, incompleteSectionsOf, missingItemsOf } from "./review.form";
import { useReviewSnapshot } from "./use-review-snapshot";
import { useReviewSubmit } from "./use-review-submit";

/** The review's heading: where focus goes back to when a new code was asked for with Submit gone. */
export const REVIEW_HEADING_ID = "hf-review-heading";

const BACK_AFTER_PANEL = [SUBMIT_ID];

/**
 * The review's snapshot and Submit together: the page shows and submits the draft it opened with
 * (useReviewSnapshot), a colleague's change since marked whether a read or a 409 found it first, and
 * "Show the latest answers" takes it in, keeping 7.4 and 7.5, with focus on the answers.
 */
function useReviewState(
  site: HotelFormSite,
  latest: HotelFormDraftView,
  botCheck: BotCheckControl,
) {
  const snapshot = useReviewSnapshot(latest);
  const submit = useReviewSubmit(site, snapshot.shown, botCheck);
  const changed = HOTEL_FORM_SECTION_KEYS.filter(
    (key) => snapshot.changed.includes(key) || submit.changed.includes(key),
  );
  const showLatest = () => {
    snapshot.showLatest();
    submit.clearChanged();
    document.getElementById(ANSWERS_HEADING_ID)?.focus();
  };
  return { shown: snapshot.shown, submit, changed, showLatest };
}

/** The review once its draft is read: everything below the in-place new code, when one is asked for. */
function Review({
  site,
  draft: latest,
}: {
  readonly site: HotelFormSite;
  readonly draft: HotelFormDraftView;
}) {
  const { flow, siteKey } = site;
  const identity = reverifyOf(flow);
  const botCheck = useBotCheck(siteKey, { action: HOTEL_FORM_SUBMIT_ACTION });
  const { shown: draft, submit, changed, showLatest } = useReviewState(site, latest, botCheck);
  // Changes made in a section and not saved yet: the summary does not show them (review fix F2).
  const pending = useHeldStatuses(site.sections);
  // When the page opened, on the API's clock (review fix C7): a colleague's save in the five minutes
  // before it is worth a warning, whatever this device's clock says.
  const [openedAt] = useState(() => Date.now());
  const apiOpenedAt = openedAt + flow.draft.clockSkewMs;
  useFocusAfterPanel(identity !== null, BACK_AFTER_PANEL, REVIEW_HEADING_ID);
  return (
    <StepShell headingId={REVIEW_HEADING_ID} title={COPY.title} lead={COPY.lead} layout="page">
      {identity ? <ReverifyPanel flow={flow} identity={identity} siteKey={siteKey} /> : null}
      <div className={columnsStyles}>
        <div className={cn(sideColumnStyles, "lg:order-last")}>
          <ChangedNotice changed={changed} onShowLatest={showLatest} />
          <ColleagueWarning saves={colleagueSavesOf(draft, apiOpenedAt)} />
          <MissingPanel
            items={missingItemsOf(draft)}
            incomplete={incompleteSectionsOf(draft)}
            sections={draft.sections}
          />
        </div>
        <div className={mainColumnStyles}>
          <AnswersSummary draft={draft} canEdit changed={changed} pending={pending} />
          <ReviewDeclarations submit={submit} botCheck={botCheck} sections={draft.sections} />
          <ButtonLink
            href={HOTEL_FORM_ROUTES.overview}
            variant="secondary"
            size="lg"
            className="self-stretch md:self-start"
          >
            {COPY.back}
          </ButtonLink>
        </div>
      </div>
    </StepShell>
  );
}

/**
 * Sends a request that no longer takes answers (submitted, in review, complete) to the status page: true
 * while it goes.
 */
function useLeaveWhenLocked(site: HotelFormSite): boolean {
  const router = useRouter();
  const status = site.flow.draft.data?.request.status ?? site.flow.me.data?.request.status;
  const isLeaving = status !== undefined && hotelFormStateOf(status) !== "ready";
  useEffect(() => {
    if (isLeaving) router.replace(HOTEL_FORM_ROUTES.status);
  }, [isLeaving, router]);
  return isLeaving;
}

/**
 * HF-06, the check before sending (D-190 §5; plan §4.4 and §8), once signed in: a colleague's change while the
 * page was open, a colleague's recent save, what is still needed, the answers with Change links (the draft as
 * the page opened with it, each section with changes not saved yet marked), 7.4 and 7.5, Turnstile and
 * Submit. While the draft loads, skeleton; when it could not load, why, with Try again; a refused session
 * asks for a new code in place (the page itself when there is nothing yet to keep). A request that no
 * longer takes answers goes to the status page.
 *
 *   <ReviewScreen site={site} />
 */
export function ReviewScreen({ site }: { readonly site: HotelFormSite }) {
  const { flow, siteKey } = site;
  const identity = reverifyOf(flow);
  const draft = flow.draft.data;
  const isLeaving = useLeaveWhenLocked(site);
  if (isLeaving) return <LoadingStep label={HOTEL_FORM_COPY.openingForm} />;
  if (draft !== undefined) return <Review site={site} draft={draft} />;
  if (identity) return <ReverifyPage flow={flow} identity={identity} siteKey={siteKey} />;
  if (flow.draft.error)
    return (
      <StepShell headingId={REVIEW_HEADING_ID} title={COPY.title} lead={COPY.failed}>
        <FormNotice notice={{ message: flow.draft.error, retryAt: null, isReload: false }} />
        <FormButton onClick={flow.draft.retry}>{HOTEL_FORM_COPY.errors.retry}</FormButton>
      </StepShell>
    );
  return <LoadingStep label={COPY.loading} />;
}
