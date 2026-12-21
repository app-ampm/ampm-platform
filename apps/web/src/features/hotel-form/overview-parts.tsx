import type { ReactNode } from "react";

import {
  HOTEL_FORM_SECTION_KEYS,
  hotelFormStateOf,
  type HotelFormDraftRequest,
  type HotelFormDraftSections,
  type HotelFormRequestStatus,
} from "@ampm/core";
import { calloutStyles, cn, flatTintStyles, textStyles, type StatusTone } from "@ampm/ui/styles";
import type { SiteIconName } from "@ampm/web-forms";

import { ButtonLink } from "@/components/site/button-link";
import { Chip } from "@/components/site/chip";

import { formCardStyles } from "./form-card.styles";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { HOTEL_FORM_ROUTES, sectionPath } from "./hotel-form-routes";
import { momentOf } from "./hotel-form-time";
import { OVERVIEW_COPY as COPY } from "./overview-copy";
import { nextSectionToDo } from "./section-status";
import { SECTION_TITLES } from "./sections-copy";

/*
 * The parts of HF-04 about the request itself (D-190 §5): its status, AMPM's note, why the answers are
 * locked or wanted again (quoting the note staff sent it back with, HF-07), and the way on: the
 * next section or the check while the form is open, else its status.
 */

/** The pill each status wears, seen from the hotel's side; the word carries the meaning. */
const STATUS_TONE: Readonly<Record<HotelFormRequestStatus, StatusTone>> = {
  open: "danger",
  changes_requested: "danger",
  submitted: "success",
  in_review: "warning",
  merged: "success",
};

/** The icon beside each status's word. */
const STATUS_ICON: Readonly<Record<HotelFormRequestStatus, SiteIconName>> = {
  open: "pencil",
  changes_requested: "pencil",
  submitted: "check",
  in_review: "clock",
  merged: "check",
};

/**
 * The request's status as its pill (the word "Status" for a screen reader), and what stands on its line.
 *
 *   <StatusRow status={request.status}>This link works until 25 Dec 2026.</StatusRow>
 */
export function StatusRow({
  status,
  children,
}: {
  readonly status: HotelFormRequestStatus;
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-row flex-wrap items-center gap-x-3.5 gap-y-2">
      <p className="flex">
        <span className="sr-only">{HOTEL_FORM_COPY.signedIn.statusLabel} </span>
        <Chip tone={STATUS_TONE[status]} size="lg" icon={STATUS_ICON[status]}>
          {HOTEL_FORM_COPY.signedIn.status[status]}
        </Chip>
      </p>
      {children}
    </div>
  );
}

/** AMPM's note for the hotel, as staff wrote it on the request. */
export function StaffNote({ note }: { readonly note: string }) {
  return (
    <section aria-labelledby="hf-staff-note" className={cn(formCardStyles, "gap-2")}>
      <h2 id="hf-staff-note" className={textStyles({ variant: "heading" })}>
        {HOTEL_FORM_COPY.signedIn.noteHeading}
      </h2>
      <p className={cn(textStyles({ tone: "body" }), "whitespace-pre-line break-words")}>{note}</p>
    </section>
  );
}

/**
 * A callout over the page: its heading and one line, on gold (needs you) or deep peacock (done), and
 * anything it quotes below the line.
 */
function Callout({
  id,
  tone,
  heading,
  body,
  children,
}: {
  readonly id: string;
  readonly tone: "gold" | "peacock";
  readonly heading: string;
  readonly body: string;
  readonly children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(calloutStyles({ look: tone === "gold" ? "needs" : "good" }), "flex-col gap-1")}
    >
      <h2 id={id} className={cn(textStyles({ variant: "subheading", tone: "primary" }), "text-lg")}>
        {heading}
      </h2>
      <p className={textStyles({ tone: "primary" })}>{body}</p>
      {children}
    </section>
  );
}

/**
 * HF-07: AMPM asked for changes, quoting the note staff sent the request back with once the draft has
 * said it (one step in from the gold). The note is the hotel's own request's,
 * read by its signed-in person only; without one the callout asks for the changes in general words.
 */
function ChangesRequestedBanner({ note }: { readonly note: string | null }) {
  const copy = COPY.changesRequested;
  if (!note)
    return (
      <Callout id="hf-banner" tone="gold" heading={copy.heading} body={copy.bodyWithoutNote} />
    );
  return (
    <Callout id="hf-banner" tone="gold" heading={copy.heading} body={copy.body}>
      <figure className={cn(flatTintStyles, "mt-2 flex flex-col gap-1 rounded px-4 py-3")}>
        <figcaption className={textStyles({ variant: "label", tone: "body" })}>
          {copy.noteLabel}
        </figcaption>
        <blockquote
          id="hf-changes-note"
          className={cn(textStyles({ tone: "primary" }), "whitespace-pre-line break-words")}
        >
          {note}
        </blockquote>
      </figure>
    </Callout>
  );
}

/** Who submitted a locked request and when, from the draft, in words. */
export function submittedLine(request: HotelFormDraftRequest | undefined): string {
  if (request?.submittedBy && request.submittedAt)
    return COPY.locked.submitted(request.submittedBy, momentOf(request.submittedAt));
  return COPY.locked.submittedPlain;
}

/**
 * Why the overview reads as it does: AMPM asked for changes, the answers are with AMPM (who submitted
 * them and when, once the draft has said), or the request is complete; nothing while the form is open.
 */
export function RequestBanner({
  status,
  request,
}: {
  readonly status: HotelFormRequestStatus;
  readonly request: HotelFormDraftRequest | undefined;
}) {
  if (status === "changes_requested")
    return <ChangesRequestedBanner note={request?.changesRequestedNote ?? null} />;
  const state = hotelFormStateOf(status);
  if (state === "locked")
    return (
      <Callout
        id="hf-banner"
        tone="peacock"
        heading={COPY.locked.heading}
        body={submittedLine(request)}
      />
    );
  if (state === "status_only") return <Callout id="hf-banner" tone="peacock" {...COPY.complete} />;
  return null;
}

/**
 * The page's one gold action, beside its heading: while the form takes answers, the first section still to
 * do, or the check once all seven are done (or before the sections are read); then where the request
 * stands.
 *
 *   <NextAction status={request.status} sections={draft?.sections} />
 */
export function NextAction({
  status,
  sections,
}: {
  readonly status: HotelFormRequestStatus;
  readonly sections: HotelFormDraftSections | undefined;
}) {
  if (hotelFormStateOf(status) !== "ready")
    return (
      <ButtonLink href={HOTEL_FORM_ROUTES.status} size="lg" className="shrink-0">
        {COPY.status}
      </ButtonLink>
    );
  const next = sections === undefined ? null : nextSectionToDo(sections);
  if (sections === undefined || next === null)
    return (
      <ButtonLink href={HOTEL_FORM_ROUTES.review} size="lg" className="shrink-0">
        {COPY.review}
      </ButtonLink>
    );
  const isUntouched = HOTEL_FORM_SECTION_KEYS.every((key) => sections[key].version === 0);
  const words = isUntouched ? COPY.sections.startWith : COPY.sections.carryOn;
  return (
    <ButtonLink href={sectionPath(next)} size="lg" wraps className="shrink-0">
      {words(SECTION_TITLES[next].title)}
    </ButtonLink>
  );
}

/**
 * The check, under the sections while some are still to do: the form can be sent with sections left, so
 * the way there is always on the page.
 *
 *   <CheckAndSend status={request.status} sections={draft.sections} />
 */
export function CheckAndSend({
  status,
  sections,
}: {
  readonly status: HotelFormRequestStatus;
  readonly sections: HotelFormDraftSections;
}) {
  if (hotelFormStateOf(status) !== "ready" || nextSectionToDo(sections) === null) return null;
  return (
    <ButtonLink href={HOTEL_FORM_ROUTES.review} variant="secondary" size="lg">
      {COPY.review}
    </ButtonLink>
  );
}
