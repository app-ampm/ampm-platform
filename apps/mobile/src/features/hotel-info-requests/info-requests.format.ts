import {
  formatDay,
  formatShortDay,
  HOTEL_FORM_SECTION_KEYS,
  isLiveHotelInfoRequestStatus,
  type HotelDuplicateHint,
  type HotelDuplicateHintReason,
  type HotelFormMode,
  type HotelInfoRequestChase,
  type HotelInfoRequestDetail,
  type HotelInfoRequestKind,
  type HotelInfoRequestLinkEmail,
  type HotelInfoRequestShareChannel,
  type HotelInfoRequestStatus,
  type HotelInfoRequestSummaryView,
  type HotelReviewPhotoPermission,
} from "@ampm/core";
import type { CalloutKind, StatusTone } from "@ampm/ui";

/*
 * How hotel information requests read on the staff screens (D-188 §7): statuses, kinds and channels in
 * words; a request's expiry, the hotel form's mode and what became of a link's email as sentences; why a
 * hotel is a duplicate hint. What has happened to a form is info-request-events.format.ts. No rendering,
 * no fetching.
 */

const STATUS_LABEL: Record<HotelInfoRequestStatus, string> = {
  open: "With the hotel",
  submitted: "To read",
  in_review: "Being read",
  changes_requested: "Changes asked",
  merged: "In the list",
  rejected: "Turned down",
  revoked: "Stopped",
};

/** Pale gold while the hotel has it, gold when it is the team's turn, peacock once it is in the list. */
const STATUS_TONE: Record<HotelInfoRequestStatus, StatusTone> = {
  open: "warning",
  submitted: "danger",
  in_review: "info",
  changes_requested: "warning",
  merged: "success",
  rejected: "neutral",
  revoked: "neutral",
};

export function infoRequestStatusLabel(status: HotelInfoRequestStatus): string {
  return STATUS_LABEL[status];
}

export function infoRequestStatusTone(status: HotelInfoRequestStatus): StatusTone {
  return STATUS_TONE[status];
}

/** How many sections the form has. */
export const FORM_SECTIONS = HOTEL_FORM_SECTION_KEYS.length;

/**
 * Where a form stands, as its chip says it: the hotel's own progress while it has the form, else its status.
 *
 * @example
 * requestChip({ status: "open", sectionsDone: 0 }); // { label: "Not started", tone: "neutral" }
 */
export function requestChip(
  request: Pick<HotelInfoRequestSummaryView, "status" | "sectionsDone">,
): {
  readonly label: string;
  readonly tone: StatusTone;
} {
  if (request.status === "open" && request.sectionsDone === 0) {
    return { label: "Not started", tone: "neutral" };
  }
  if (request.status === "open") return { label: "Filling it in", tone: "info" };
  return { label: STATUS_LABEL[request.status], tone: STATUS_TONE[request.status] };
}

/** "4 of 7": the sections the hotel has done. */
export function sectionsText(request: Pick<HotelInfoRequestSummaryView, "sectionsDone">): string {
  return `${request.sectionsDone} of ${FORM_SECTIONS}`;
}

/** Under a form's chip in the list: that its link has ended, else when anything last changed. */
export function activityText(request: HotelInfoRequestSummaryView, now: Date): string {
  if (isLinkExpired(request)) return `Link ended ${formatShortDay(request.expiresAt, now)}`;
  return `Changed ${formatShortDay(request.lastActivityAt, now)}`;
}

/** The hotel's place, and that it is not in the list yet: "Udaipur, a new hotel". */
export function requestPlace(request: HotelInfoRequestSummaryView): string {
  const isNew = request.target === "new" && request.hotelId === null;
  return [request.destinationName, isNew ? "a new hotel" : null].filter(Boolean).join(", ");
}

/** Under a hotel's name on a phone: "Udaipur, first form"; a test says so. */
export function requestUnderName(request: HotelInfoRequestSummaryView): string {
  const kind = infoRequestKindLabel(request.kind).toLowerCase();
  return [requestPlace(request), kind, request.isTest ? "a test" : null].filter(Boolean).join(", ");
}

/** How a form stands on a phone: "To read, changed 20 Dec", "Not started, link ended 20 Dec". */
export function requestStanding(request: HotelInfoRequestSummaryView, now: Date): string {
  const activity = activityText(request, now);
  return `${requestChip(request).label}, ${activity.charAt(0).toLowerCase()}${activity.slice(1)}`;
}

const PHOTO_PERMISSION_LABEL: Record<HotelReviewPhotoPermission, string> = {
  yes: "We may show their photos",
  no: "We may not show their photos",
  none: "Photos not answered",
  withdrawn: "Photo permission taken back",
};

const PHOTO_PERMISSION_TONE: Record<HotelReviewPhotoPermission, StatusTone> = {
  yes: "success",
  no: "warning",
  none: "neutral",
  withdrawn: "warning",
};

/** The submitter's answer to 7.5 (`photoPermission`) as a review chip reads it (TW-100). */
export function infoRequestPhotoPermissionLabel(permission: HotelReviewPhotoPermission): string {
  return PHOTO_PERMISSION_LABEL[permission];
}

export function infoRequestPhotoPermissionTone(permission: HotelReviewPhotoPermission): StatusTone {
  return PHOTO_PERMISSION_TONE[permission];
}

const KIND_LABEL: Record<HotelInfoRequestKind, string> = {
  onboarding: "First form",
  refresh: "An update",
};

export function infoRequestKindLabel(kind: HotelInfoRequestKind): string {
  return KIND_LABEL[kind];
}

/** What to chase (D-188 §7); the API's `in_progress` is a form the team is reading. */
const CHASE_LABEL: Record<HotelInfoRequestChase, string> = {
  no_code: "Not opened in a week",
  in_progress: "Being read",
  submitted: "To read",
  changes_requested: "Changes asked",
  expiring_soon: "Link ends soon",
  expired: "Link ended",
};

export function infoRequestChaseLabel(chase: HotelInfoRequestChase): string {
  return CHASE_LABEL[chase];
}

const CHANNEL_LABEL: Record<HotelInfoRequestShareChannel, string> = {
  whatsapp: "WhatsApp",
  copy: "Copied the link",
  other: "Another way",
};

export function shareChannelLabel(channel: HotelInfoRequestShareChannel): string {
  return CHANNEL_LABEL[channel];
}

/** The catalogue's name for the hotel, or a new hotel's proposed name. */
export function infoRequestHotelName(request: HotelInfoRequestSummaryView): string {
  return request.hotelName ?? request.proposedName ?? request.reference;
}

/** A new hotel's proposed identity: its name, destination and web address; null for a catalogue hotel. */
export function proposedHotelText(request: HotelInfoRequestSummaryView): string | null {
  if (request.target !== "new") return null;
  const parts = [request.proposedName, request.destinationName, request.proposedWebAddress];
  return parts.filter(Boolean).join(", ");
}

/** A screen reader's summary of a queue row: reference, hotel, place, status, expiry, test. */
export function requestRowSummary(request: HotelInfoRequestSummaryView): string {
  const parts = [request.reference, infoRequestHotelName(request)];
  if (request.destinationName) parts.push(request.destinationName);
  parts.push(infoRequestStatusLabel(request.status).toLowerCase());
  if (isLiveHotelInfoRequestStatus(request.status) && request.isExpired) {
    parts.push("its link has ended");
  }
  if (request.isTest) parts.push("a test");
  return parts.join(", ");
}

/** Whether a live request's link has passed its expiry. */
export function isLinkExpired(request: HotelInfoRequestSummaryView): boolean {
  return isLiveHotelInfoRequestStatus(request.status) && request.isExpired;
}

/** Until when a live link works, since when it has not, or why it no longer opens the form. */
export function expiryText(request: HotelInfoRequestSummaryView): string {
  if (isLiveHotelInfoRequestStatus(request.status)) {
    const day = formatDay(request.expiresAt);
    return request.isExpired ? `The link ended on ${day}` : `The link works until ${day}`;
  }
  if (request.status === "revoked" && request.revokedAt) {
    return `The link was stopped on ${formatDay(request.revokedAt)}`;
  }
  if (request.statusOnlyUntil) {
    return `The link only says where the form stands, until ${formatDay(request.statusOnlyUntil)}`;
  }
  return "The link no longer opens the form";
}

/** The live request of a hotel's history, else its latest; null when it has none. */
export function currentRequestOf(
  requests: readonly HotelInfoRequestSummaryView[],
): HotelInfoRequestSummaryView | null {
  return (
    requests.find((request) => isLiveHotelInfoRequestStatus(request.status)) ?? requests[0] ?? null
  );
}

/** What the hotel form's mode means for a request's link and its email. */
export interface FormModeNotice {
  readonly kind: CalloutKind;
  readonly title: string;
  readonly description: string;
}

/**
 * The notice the sheets show beside "Email it": what the mode lets reach the hotel, for a test request
 * or another.
 *
 * @example
 * formModeNotice("test_only", false).title; // "Hotel forms are being tested"
 */
export function formModeNotice(mode: HotelFormMode, isTest: boolean): FormModeNotice {
  if (mode === "on") {
    return {
      kind: "success",
      title: "Hotel forms are on",
      description: "The link opens the form, and we can email it for you.",
    };
  }
  if (mode === "test_only") {
    return {
      kind: "warning",
      title: "Hotel forms are being tested",
      description: isTest
        ? "This is a test, so its link opens the form and can be emailed."
        : "Only test forms work for now. This link is not emailed, and opens nothing until forms are on.",
    };
  }
  return {
    kind: "warning",
    title: "Hotel forms are off",
    description:
      "No email goes out and the link opens nothing until a Super Admin turns them on. You can still make the form and keep its link.",
  };
}

/** What became of a link's email, after a create or a reissue. */
export function emailOutcomeText(
  email: HotelInfoRequestLinkEmail,
  request: HotelInfoRequestDetail,
): string {
  if (email === "queued") {
    const to = "recipientEmail" in request ? request.recipientEmail : null;
    return `Emailed to ${to ?? "the hotel"}.`;
  }
  if (email === "mode_off")
    return "Not emailed, because hotel forms are off. Keep the link to share later.";
  if (email === "mode_test_only") {
    return "Not emailed, because only test forms are emailed for now.";
  }
  if (email === "failed") {
    return "The email did not go. Copy or share the link, or make a new one and email that.";
  }
  return "Not emailed.";
}

const HINT_REASON: Record<HotelDuplicateHintReason, string> = {
  name: "Same name",
  name_variant: "Same as one of its other names",
  web_address: "Same web address",
  website_host: "Same website host",
};

/** Why a hotel is a duplicate hint; a shared host is weak evidence, and a deleted hotel says so. */
export function duplicateHintReasons(hint: HotelDuplicateHint): string {
  const reasons = hint.reasons.map((reason) =>
    reason === "website_host" && hint.sharedHost
      ? `${HINT_REASON[reason]}, shared by several hotels`
      : HINT_REASON[reason],
  );
  if (hint.deletedAt) reasons.push(`Removed ${formatDay(hint.deletedAt)}`);
  return reasons.join(", ");
}
