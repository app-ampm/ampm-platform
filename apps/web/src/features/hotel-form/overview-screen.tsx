import {
  HOTEL_FORM_SECTION_KEYS,
  formatDay,
  hotelFormStateOf,
  type HotelFormDraftSections,
  type HotelFormMe,
} from "@ampm/core";

import { FormButton, FormNotice, QuietLine } from "./form-parts";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { lastSavedLine, lastSavedSection } from "./last-saved";
import { LoadingStep } from "./loading-step";
import { OVERVIEW_COPY } from "./overview-copy";
import { Helpers } from "./overview-helpers";
import { CheckAndSend, NextAction, RequestBanner, StaffNote, StatusRow } from "./overview-parts";
import { OverviewProgress } from "./overview-progress";
import { OverviewSections } from "./overview-sections";
import { QuickStart } from "./quick-start";
import { ReverifyPage, ReverifyPanel, reverifyOf, useFocusAfterPanel } from "./reverify-panel";
import { doneSectionsOf } from "./section-status";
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

/** "3 of 7 sections done. Last saved by you today at 11:42.", once the sections are read. */
function progressLine(sections: HotelFormDraftSections): string {
  const done = OVERVIEW_COPY.sections.progress(
    doneSectionsOf(sections),
    HOTEL_FORM_SECTION_KEYS.length,
  );
  const latest = lastSavedSection(sections);
  const saved = latest === null ? null : lastSavedLine(latest);
  return saved === null ? `${done}.` : `${done}. ${saved}.`;
}

/** What stands beside the sections at a desk, under them on a phone: who, what AMPM said, and the way out. */
function OverviewAside({
  flow,
  me,
  sections,
}: Pick<OverviewScreenProps, "flow" | "sections"> & { readonly me: HotelFormMe }) {
  const { person, request } = me;
  const state = hotelFormStateOf(request.status);
  return (
    <div className="flex min-w-0 flex-col gap-4.5 lg:w-80 lg:shrink-0">
      {request.staffNote ? <StaffNote note={request.staffNote} /> : null}
      {flow.draft.data ? <Helpers contributors={flow.draft.data.contributors} /> : null}
      {state === "ready" ? <QuickStart /> : null}
      <YourDetails person={person} canEdit={state !== "status_only"} onSave={flow.saveDetails} />
      <SignOutButton flow={flow} sections={sections} />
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
  const draft = flow.draft.data;
  useFocusAfterPanel(identity !== null, BACK_AFTER_PANEL, OVERVIEW_HEADING_ID);
  return (
    <StepShell
      headingId={OVERVIEW_HEADING_ID}
      title={request.displayLabel ?? COPY.defaultTitle}
      lead={draft ? progressLine(draft.sections) : undefined}
      beside={<NextAction status={request.status} sections={draft?.sections} />}
      layout="page"
    >
      {identity ? <ReverifyPanel flow={flow} identity={identity} siteKey={siteKey} /> : null}
      {draft ? <OverviewProgress sections={draft.sections} /> : null}
      <StatusRow status={request.status}>
        <QuietLine>{HOTEL_FORM_COPY.linkUntil(formatDay(request.expiresAt))}</QuietLine>
      </StatusRow>
      <RequestBanner status={request.status} request={draft?.request} />
      <div className="flex min-w-0 flex-col gap-4.5 lg:flex-row lg:items-start lg:gap-5.5">
        <div className="flex min-w-0 flex-1 flex-col gap-4.5">
          <OverviewSections draft={flow.draft} sections={sections} />
          {draft ? <CheckAndSend status={request.status} sections={draft.sections} /> : null}
        </div>
        <OverviewAside flow={flow} me={me} sections={sections} />
      </div>
    </StepShell>
  );
}

/**
 * HF-04, the overview (D-190 §5; plan §4.4 and §8; Hotel-2-Overview), where signing in lands: AMPM's
 * label, how far the form has got and the way on; the request's status, a changes-requested or locked
 * banner; the seven sections with their status; beside them AMPM's note, who else is helping, "Short on
 * time?", your own details with Edit, and Sign out (which asks first while a section has changes not saved
 * yet). A refused
 * session asks for a new code in place at the top, everything below kept as it was; with no request to
 * show yet, the new code is the page.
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
