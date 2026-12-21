import {
  formatDay,
  formatMoment,
  listInWords,
  type HotelInfoRequestActorKind,
  type HotelInfoRequestEventView,
} from "@ampm/core";

/*
 * What has happened to a hotel form (D-188 §7), one line an event: what, when and by whom, from the
 * event's type and its masked detail, which names no one and quotes nothing a hotel typed. Pure.
 */

const ACTOR: Record<HotelInfoRequestActorKind, string> = {
  staff: "the team",
  hotel_person: "the hotel",
  system: "automatically",
};

const FIELD_NAME: Record<string, string> = {
  displayLabel: "label",
  staffNote: "note",
  recipientName: "name it goes to",
  recipientEmail: "email it goes to",
  // A hotel person's own details (D-189 §4, `person_updated`).
  fullName: "name",
  designation: "job title",
};

function textOf(detail: HotelInfoRequestEventView["detail"], key: string): string | null {
  const value = detail?.[key];
  return typeof value === "string" ? value : null;
}

/** What an event did, from its type and its masked detail. */
function eventWhat(event: HotelInfoRequestEventView): string {
  const { detail } = event;
  switch (event.eventType) {
    case "created":
      return "Form made";
    case "link_reissued":
      return "New link made";
    case "link_emailed":
      return "Link emailed";
    case "share_recorded": {
      const channel = textOf(detail, "channel");
      if (channel === "whatsapp") return "Shared on WhatsApp";
      return channel === "copy" ? "Link copied" : "Shared another way";
    }
    case "updated": {
      const fields = Array.isArray(detail?.["fields"]) ? detail["fields"] : [];
      return `Changed the ${listInWords(fields.map((field) => FIELD_NAME[field] ?? field))}`;
    }
    case "expiry_extended": {
      const to = textOf(detail, "to");
      return to ? `More time, until ${formatDay(to)}` : "More time given";
    }
    case "revoked":
      return textOf(detail, "cause") === "hotel_deleted"
        ? "Stopped, because the hotel was removed"
        : "Stopped";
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
        ? "Asked for a code, by SMS"
        : "Asked for a code, shown on screen";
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

/** A withdrawal's line, with the photos it took out of client view when a merge had shown them. */
function withdrawalWhat(detail: HotelInfoRequestEventView["detail"]): string {
  const what =
    textOf(detail, "kind") === "display_authorisation"
      ? "Took back the yes to showing their photos (question 7.5)"
      : "Took back everything they agreed to";
  const flagged = detail?.["photosFlagged"];
  if (typeof flagged !== "number" || flagged < 1) return what;
  const photos = flagged === 1 ? "1 photo" : `${flagged} photos`;
  return `${what}. ${photos} taken away from clients, to set to Only the team`;
}

/** What the form's own events did (D-190 §1): no line quotes what a hotel typed. */
function formEventWhat(event: HotelInfoRequestEventView): string {
  const { detail } = event;
  switch (event.eventType) {
    case "submitted": {
      const revision = detail?.["revision"];
      return typeof revision === "number" ? `Sent back, version ${revision}` : "Sent back";
    }
    case "correction_requested":
      return "Asked for a correction";
    case "consent_withdrawn":
      return withdrawalWhat(detail);
    case "removal_requested":
      return "Asked for their details to be removed";
    default:
      return "Form changed";
  }
}

/** One thing that happened to a form: what, and under it when and by whom. */
export function eventParts(event: HotelInfoRequestEventView): {
  readonly what: string;
  readonly when: string;
} {
  return {
    what: eventWhat(event),
    when: `${formatMoment(event.occurredAt)}, ${ACTOR[event.actorKind]}`,
  };
}
