import { formatDay, hotelFormStateOf, type HotelFormDraftView, type HotelFormMe } from "@ampm/core";
import { cn } from "@ampm/ui/styles";

import { columnsStyles, mainColumnStyles, sideColumnStyles } from "./form-card.styles";
import { FormButton, FormNotice } from "./form-parts";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { LoadingStep } from "./loading-step";
import { OverviewCard } from "./overview-card";
import { OVERVIEW_COPY } from "./overview-copy";
import { Helpers } from "./overview-helpers";
import { CheckAndSend, StatusRow } from "./overview-parts";
import { OverviewSections } from "./overview-sections";
import { QuickStart, StaffNote, WhoSees } from "./overview-side";
import { ReverifyPage, ReverifyPanel, reverifyOf, useFocusAfterPanel } from "./reverify-panel";
import { SECTIONS_COPY } from "./sections-copy";
import type { HeldSections } from "./sections/held-sections";
import { SignOutButton } from "./sign-out-button";
import { StepShell } from "./step-shell";
import type { HotelFormFlow } from "./use-hotel-form-flow";
import { EDIT_SAVE_ID, YourDetails } from "./your-details";

const COPY = HOTEL_FORM_COPY.signedIn;

/** The overview's heading: where focus goes back to when a new code was asked for with no edit open. */
export const OVERVIEW_HEADING_ID = "hf-request-heading";

const BACK_AFTER_PANEL = [EDIT_SAVE_ID];

export interface OverviewScreenProps {
  readonly flow: HotelFormFlow;
  readonly siteKey: string;
  /** The layout's held sections: the list says which have changes not saved yet. */
  readonly sections?: HeldSections | undefined;
}

/** Under the request's name: what the form is and how long it takes, and until when the link works. */
function leadOf(me: HotelFormMe, draft: HotelFormDraftView | undefined): string {
  const { status, expiresAt } = me.request;
  const day = formatDay(expiresAt);
  if (hotelFormStateOf(status) !== "ready") return HOTEL_FORM_COPY.linkUntil(day);
  return draft?.request.kind === "refresh"
    ? `${SECTIONS_COPY.refresh.lead} ${HOTEL_FORM_COPY.linkUntil(day)}`
    : OVERVIEW_COPY.lead(day);
}

/** Beside the sections at a desk, over them on a phone: the ivory card, AMPM's note, and two short helps. */
function OverviewAside({
  flow,
  me,
}: Pick<OverviewScreenProps, "flow"> & { readonly me: HotelFormMe }) {
  const { request } = me;
  return (
    <div className={cn(sideColumnStyles, "lg:order-last")}>
      <OverviewCard status={request.status} draft={flow.draft.data} />
      {request.staffNote ? <StaffNote note={request.staffNote} /> : null}
      {hotelFormStateOf(request.status) === "ready" ? (
        <>
          <QuickStart />
          <WhoSees />
        </>
      ) : null}
    </div>
  );
}

/** The sections, the check, then who is helping, the person's own details and the way out. */
function OverviewMain({
  flow,
  me,
  sections,
}: Pick<OverviewScreenProps, "flow" | "sections"> & { readonly me: HotelFormMe }) {
  const { person, request } = me;
  const draft = flow.draft.data;
  return (
    <div className={mainColumnStyles}>
      <div className="flex min-w-0 flex-col gap-7">
        <OverviewSections draft={flow.draft} sections={sections} />
        {draft ? <CheckAndSend status={request.status} sections={draft.sections} /> : null}
      </div>
      <div className="grid gap-9 md:grid-cols-2 md:gap-x-9">
        {draft ? <Helpers contributors={draft.contributors} /> : null}
        <div className="flex min-w-0 flex-col items-start gap-6">
          <YourDetails
            person={person}
            canEdit={hotelFormStateOf(request.status) !== "status_only"}
            onSave={flow.saveDetails}
          />
          <SignOutButton flow={flow} sections={sections} />
        </div>
      </div>
    </div>
  );
}

/** HF-04 with its request: everything below the in-place new code, when one is asked for. */
function Overview({
  flow,
  me,
  siteKey,
  sections,
}: OverviewScreenProps & {
  readonly me: HotelFormMe;
}) {
  const { request } = me;
  const identity = reverifyOf(flow);
  useFocusAfterPanel(identity !== null, BACK_AFTER_PANEL, OVERVIEW_HEADING_ID);
  return (
    <StepShell
      headingId={OVERVIEW_HEADING_ID}
      title={request.displayLabel ?? COPY.defaultTitle}
      lead={leadOf(me, flow.draft.data)}
      under={<StatusRow status={request.status} />}
      layout="page"
    >
      {identity ? <ReverifyPanel flow={flow} identity={identity} siteKey={siteKey} /> : null}
      <div className={columnsStyles}>
        <OverviewAside flow={flow} me={me} />
        <OverviewMain flow={flow} me={me} sections={sections} />
      </div>
    </StepShell>
  );
}

/**
 * HF-04, the overview (D-190 §5; plan §4.4 and §8; AHotelForm), where signing in lands: AMPM's label, large,
 * what the form is and the request's status; the ivory card with what AMPM asks, how far the form has got and
 * the way on; AMPM's note, "Short on time?" and who sees the answers; the seven sections with their status;
 * then who else is helping, your own details with Edit, and Sign out (which asks first while a section has
 * changes not saved yet). At a desk the card and its panels stand beside the sections. A refused session asks
 * for a new code in place at the top, everything below kept as it was; with no request to show yet, the new
 * code is the page.
 *
 *   <OverviewScreen flow={flow} siteKey={siteKey} />
 */
export function OverviewScreen({ flow, siteKey, sections }: OverviewScreenProps) {
  const { me } = flow;
  const identity = reverifyOf(flow);
  if (me.data) return <Overview flow={flow} me={me.data} siteKey={siteKey} sections={sections} />;
  if (identity) return <ReverifyPage flow={flow} identity={identity} siteKey={siteKey} />;
  if (me.error)
    return (
      <StepShell headingId={OVERVIEW_HEADING_ID} title={COPY.defaultTitle}>
        <FormNotice notice={{ message: me.error, retryAt: null, isReload: false }} />
        <FormButton onClick={me.retry}>{HOTEL_FORM_COPY.errors.retry}</FormButton>
      </StepShell>
    );
  return <LoadingStep label={COPY.loading} />;
}
