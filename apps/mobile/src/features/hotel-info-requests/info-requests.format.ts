import {
  formatDay,
  formatMoment,
  isLiveHotelInfoRequestStatus,
  type HotelDuplicateHint,
  type HotelDuplicateHintReason,
  type HotelFormMode,
  type HotelInfoRequestActorKind,
  type HotelInfoRequestChase,
  type HotelInfoRequestDetail,
  type HotelInfoRequestEventView,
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
 * words; a request's expiry, the hotel form's mode and what became of a link's email as sentences; a
 * history line per event; why a hotel is a duplicate hint. No rendering, no fetching.
 */

const STATUS_LABEL: Record<HotelInfoRequestStatus, string> = {
  open: "Open",
  submitted: "Submitted",
  in_review: "In review",
  changes_requested: "Changes requested",
  merged: "Merged",
  rejected: "Rejected",
  revoked: "Revoked",
};

/** Waiting on the hotel is gold glass; the Hotel team's turn is the solid needs-you chip. */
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

const PHOTO_PERMISSION_LABEL: Record<HotelReviewPhotoPermission, string> = {
  yes: "Photos: permission given",
  no: "Photos: permission declined",
  none: "Photos: not answered",
  withdrawn: "Photos: permission withdrawn",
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
  onboarding: "Onboarding",
  refresh: "Refresh",
};

export function infoRequestKindLabel(kind: HotelInfoRequestKind): string {
  return KIND_LABEL[kind];
}

/** TW-99's chase buckets (D-188 §7): how the queue narrows to what needs chasing. */
const CHASE_LABEL: Record<HotelInfoRequestChase, string> = {
  no_code: "No code requested",
  in_progress: "In progress",
  submitted: "Submitted",
  changes_requested: "Changes requested",
  expiring_soon: "Expiring soon",
  expired: "Expired",
};

export function infoRequestChaseLabel(chase: HotelInfoRequestChase): string {
  return CHASE_LABEL[chase];
}

const CHANNEL_LABEL: Record<HotelInfoRequestShareChannel, string> = {
  whatsapp: "WhatsApp",
  copy: "Copy",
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
  return parts.filter(Boolean).join(" · ");
}

/** A screen reader's summary of a queue row: reference, hotel, place, status, expiry, test. */
export function requestRowSummary(request: HotelInfoRequestSummaryView): string {
  const parts = [request.reference, infoRequestHotelName(request)];
  if (request.destinationName) parts.push(request.destinationName);
  parts.push(infoRequestStatusLabel(request.status).toLowerCase());
  if (isLiveHotelInfoRequestStatus(request.status) && request.isExpired) {
    parts.push("link expired");
  }
  if (request.isTest) parts.push("test request");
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
    return request.isExpired ? `Link expired on ${day}` : `Link valid until ${day}`;
  }
  if (request.status === "revoked" && request.revokedAt) {
    return `Link revoked on ${formatDay(request.revokedAt)}`;
  }
  if (request.statusOnlyUntil) {
    return `Status only until ${formatDay(request.statusOnlyUntil)}`;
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
 * formModeNotice("test_only", false).title; // "The hotel form is in test mode"
 */
export function formModeNotice(mode: HotelFormMode, isTest: boolean): FormModeNotice {
  if (mode === "on") {
    return {
      kind: "success",
      title: "The hotel form is on",
      description: "The link opens the form, and Email it sends it to the recipient.",
    };
  }
  if (mode === "test_only") {
    return {
      kind: "warning",
      title: "The hotel form is in test mode",
      description: isTest
        ? "This test request's link opens the form, and Email it sends it."
        : "Only test requests reach a hotel: this link is not emailed and opens nothing until the form is on.",
    };
  }
  return {
    kind: "warning",
    title: "The hotel form is off",
    description:
      "No email reaches a hotel and the link opens nothing until a Super Admin switches the form on. You can still prepare the request and keep its link.",
  };
}

/** What became of a link's email, after a create or a reissue. */
export function emailOutcomeText(
  email: HotelInfoRequestLinkEmail,
  request: HotelInfoRequestDetail,
): string {
  if (email === "queued") {
    const to = "recipientEmail" in request ? request.recipientEmail : null;
    return `Emailed to ${to ?? "the recipient"}.`;
  }
  if (email === "mode_off") return "Not emailed: the hotel form is off. Keep the link to share it.";
  if (email === "mode_test_only") {
    return "Not emailed: in test mode only test requests are emailed.";
  }
  if (email === "failed") {
    return "The email could not be queued. Copy or share the link, or reissue it with Email it.";
  }
  return "Not emailed.";
}

const ACTOR: Record<HotelInfoRequestActorKind, string> = {
  staff: "Staff",
  hotel_person: "The hotel",
  system: "System",
};

const FIELD_NAME: Record<string, string> = {
  displayLabel: "label",
  staffNote: "note",
  recipientName: "recipient name",
  recipientEmail: "recipient email",
  // A hotel person's own details (D-189 §4, `person_updated`).
  fullName: "name",
  designation: "designation",
};

/** "a", "a and b", "a, b and c". */
function listInWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;
}

function textOf(detail: HotelInfoRequestEventView["detail"], key: string): string | null {
  const value = detail?.[key];
  return typeof value === "string" ? value : null;
}

/** What an event did, from its type and its masked detail. */
function eventWhat(event: HotelInfoRequestEventView): string {
  const { detail } = event;
  switch (event.eventType) {
    case "created":
      return "Request created";
    case "link_reissued":
      return `New link issued (link ${String(detail?.["generation"] ?? "")})`;
    case "link_emailed":
      return "Link emailed";
    case "share_recorded": {
      const channel = textOf(detail, "channel");
      if (channel === "whatsapp") return "Shared on WhatsApp";
      return channel === "copy" ? "Shared by copy" : "Shared another way";
    }
    case "updated": {
      const fields = Array.isArray(detail?.["fields"]) ? detail["fields"] : [];
      return `Edited the ${listInWords(fields.map((field) => FIELD_NAME[field] ?? field))}`;
    }
    case "expiry_extended": {
      const to = textOf(detail, "to");
      return to ? `Extended to ${formatDay(to)}` : "Link extended";
    }
    case "revoked":
      return textOf(detail, "cause") === "hotel_deleted"
        ? "Revoked: the hotel was deleted"
        : "Revoked";
    default:
      return personEventWhat(event);
  }
}

/** What a hotel person's event did (D-189 §6): the details name no one, so neither does the line. */
function personEventWhat(event: HotelInfoRequestEventView): string {
  const { detail } = event;
  switch (event.eventType) {
    case "code_requested":
      return textOf(detail, "delivery") === "sms"
        ? "Code requested (sent by SMS)"
        : "Code requested (shown on screen)";
    case "person_verified":
      return detail?.["returning"] === true ? "A person signed in again" : "A new person joined";
    case "person_updated": {
      const fields = Array.isArray(detail?.["fields"]) ? detail["fields"] : [];
      return `A person changed their ${listInWords(fields.map((field) => FIELD_NAME[field] ?? field))}`;
    }
    default:
      return formEventWhat(event);
  }
}

/** What the form's own events did (D-190 §1): no line quotes what a hotel typed. */
/** A withdrawal's line, with the photos it took out of client view when a merge had shown them. */
function withdrawalWhat(detail: HotelInfoRequestEventView["detail"]): string {
  const what =
    textOf(detail, "kind") === "display_authorisation"
      ? "A person withdrew the display authorisation (7.5)"
      : "A person withdrew all their consents";
  const flagged = detail?.["photosFlagged"];
  if (typeof flagged !== "number" || flagged < 1) return what;
  const photos = flagged === 1 ? "1 photo" : `${flagged} photos`;
  return `${what}; ${photos} taken out of client view, to set to Internal only`;
}

function formEventWhat(event: HotelInfoRequestEventView): string {
  const { detail } = event;
  switch (event.eventType) {
    case "submitted": {
      const revision = detail?.["revision"];
      return typeof revision === "number" ? `Submitted (revision ${revision})` : "Submitted";
    }
    case "correction_requested":
      return "A correction was requested";
    case "consent_withdrawn":
      return withdrawalWhat(detail);
    case "removal_requested":
      return "A person asked for their details to be removed";
    default:
      return "Request changed";
  }
}

/** One history line: what happened, when, and who did it. */
export function eventLine(event: HotelInfoRequestEventView): string {
  return `${eventWhat(event)} · ${formatMoment(event.occurredAt)} · ${ACTOR[event.actorKind]}`;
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
  if (hint.deletedAt) reasons.push(`Deleted ${formatDay(hint.deletedAt)}`);
  return reasons.join(" · ");
}
