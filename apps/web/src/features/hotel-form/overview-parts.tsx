import {
  HOTEL_FORM_SECTION_KEYS,
  hotelFormStateOf,
  type HotelFormDraftRequest,
  type HotelFormDraftSections,
  type HotelFormRequestStatus,
} from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { HOTEL_FORM_ROUTES, sectionPath } from "./hotel-form-routes";
import { momentOf } from "./hotel-form-time";
import { OVERVIEW_COPY as COPY } from "./overview-copy";
import { nextSectionToDo } from "./section-status";
import { SECTION_TITLES } from "./sections-copy";
import { StateWords, type StateLook } from "./state-words";

/*
 * The parts of HF-04 about the request itself (D-190 §5): its status, who sent it, and the way on: the
 * next section or the check while the form is open, else its status.
 */

/** How each status reads, seen from the hotel's side: what waits for the hotel is gold. */
const STATUS_LOOK: Readonly<Record<HotelFormRequestStatus, StateLook>> = {
  open: "quiet",
  changes_requested: "todo",
  submitted: "done",
  in_review: "quiet",
  merged: "done",
};

/**
 * The request's status, in words.
 *
 *   <StatusRow status={request.status} />
 */
export function StatusRow({ status }: { readonly status: HotelFormRequestStatus }) {
  return (
    <p className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1">
      <span className={textStyles({ variant: "bodySmall", tone: "body" })}>
        {HOTEL_FORM_COPY.signedIn.statusLabel}{" "}
      </span>
      <StateWords look={STATUS_LOOK[status]}>{HOTEL_FORM_COPY.signedIn.status[status]}</StateWords>
    </p>
  );
}

/** Who submitted a locked request and when, from the draft, in words. */
export function submittedLine(request: HotelFormDraftRequest | undefined): string {
  if (request?.submittedBy && request.submittedAt)
    return COPY.locked.submitted(request.submittedBy, momentOf(request.submittedAt));
  return COPY.locked.submittedPlain;
}

/**
 * The page's one main action, on its ivory card: while the form takes answers, the first section still to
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
      <ButtonLink href={HOTEL_FORM_ROUTES.status} size="lg" fullWidth wraps>
        {COPY.status}
      </ButtonLink>
    );
  const next = sections === undefined ? null : nextSectionToDo(sections);
  if (sections === undefined || next === null)
    return (
      <ButtonLink href={HOTEL_FORM_ROUTES.review} size="lg" fullWidth>
        {COPY.review}
      </ButtonLink>
    );
  const isUntouched = HOTEL_FORM_SECTION_KEYS.every((key) => sections[key].version === 0);
  const words = isUntouched ? COPY.sections.startWith : COPY.sections.carryOn;
  return (
    <ButtonLink href={sectionPath(next)} size="lg" fullWidth wraps className="text-center">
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
    <ButtonLink
      href={HOTEL_FORM_ROUTES.review}
      variant="secondary"
      size="lg"
      className="self-stretch md:self-start"
    >
      {COPY.review}
    </ButtonLink>
  );
}
