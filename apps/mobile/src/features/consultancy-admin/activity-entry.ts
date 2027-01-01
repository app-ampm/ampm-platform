import {
  HOTEL_ENQUIRY_EVENT_MAX,
  type HotelEnquiryEventCreateRequest,
  type HotelEnquiryStatus,
} from "@ampm/core";

import type { ChoiceOption } from "./consultancy-admin.form";

/**
 * What staff write into an enquiry's activity (pure, so it is tested without rendering). The team's words
 * and the client's are two texts from the first keystroke to the request (D-261): changing the kind of
 * entry never carries one into the other, so a private rate cannot end up in the client's box.
 */

export type EntryKind = Extract<
  HotelEnquiryEventCreateRequest["eventType"],
  "hotel_response" | "negotiation_note" | "client_update"
>;

/** Which of the three it is, the client's by the name the page calls them. */
export const entryKinds = (callName: string): ReadonlyArray<ChoiceOption<EntryKind>> => [
  { value: "hotel_response", label: "What the hotel said" },
  { value: "negotiation_note", label: "Note for the team" },
  { value: "client_update", label: `For ${callName}` },
];

export interface EntryDraft {
  readonly kind: EntryKind;
  /** Staff only: the hotel's own words, or the note. */
  readonly teamWords: string;
  /** What the client reads, in words written for them. */
  readonly clientWords: string;
}

export const EMPTY_ENTRY: EntryDraft = { kind: "hotel_response", teamWords: "", clientWords: "" };

/** Whether the kind has a private box, and whether it has one the client reads. */
export function boxesOf(kind: EntryKind): { readonly team: boolean; readonly client: boolean } {
  return { team: kind !== "client_update", client: kind !== "negotiation_note" };
}

const fits = (text: string): boolean => text.trim().length <= HOTEL_ENQUIRY_EVENT_MAX;

/** The request for a draft, or null while its required box is empty. */
export function entryRequest(draft: EntryDraft): HotelEnquiryEventCreateRequest | null {
  const boxes = boxesOf(draft.kind);
  const team = boxes.team ? draft.teamWords.trim() : "";
  const client = boxes.client ? draft.clientWords.trim() : "";
  const required = boxes.team ? team : client;
  if (required === "" || !fits(team) || !fits(client)) return null;
  return {
    eventType: draft.kind,
    summary: required,
    clientSummary: boxes.team && client !== "" ? client : null,
    internalOnly: boxes.team,
    documentId: null,
  };
}

/** Whether saving this request puts something in front of the client. */
export function tellsClient(request: HotelEnquiryEventCreateRequest): boolean {
  return !request.internalOnly || request.clientSummary !== null;
}

/** What the client's box says will happen, by where the enquiry stands. */
export function clientBoxHelp(kind: EntryKind, status: HotelEnquiryStatus): string {
  if (kind === "client_update") return "The client reads this on their enquiry and is notified.";
  return status === "awaiting_hotel"
    ? "Optional. If you write here, the client is notified and the enquiry moves to Response received."
    : "Optional. If you write here, the client reads it on their enquiry and is notified.";
}

/** What the button does, in words that say who will read it: "Send to Ishika", "Save for the team". */
export function saveLabel(
  request: HotelEnquiryEventCreateRequest | null,
  kind: EntryKind,
  callName: string,
): string {
  if (kind === "client_update") return `Send to ${callName}`;
  return request && tellsClient(request) ? `Save, and tell ${callName}` : "Save for the team";
}
