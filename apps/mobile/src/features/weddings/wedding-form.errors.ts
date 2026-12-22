import type { ErrorDetail } from "@ampm/core";

import type { WeddingDraft } from "./wedding-form";

/*
 * Where the wedding form's errors sit: each under the field the request names it by, whether the form
 * found it or the server did.
 */

/** The fields that can be wrong, in the order the page shows them, with their labels. */
const LABELS = {
  accountId: "Client",
  name: "Name",
  dateFrom: "First day",
  dateTo: "Last day",
  destinationId: "Place",
  primaryHotelId: "Hotel",
  guestEstimate: "Guests",
  link: "What comes with it",
  projectLeadUserId: "Who runs it",
  primaryServiceAgreementId: "Agreement",
  internalNotes: "Notes",
} as const;

export type WeddingField = keyof typeof LABELS;
export type WeddingFieldErrors = Partial<Record<WeddingField, string>>;

const ORDER = Object.keys(LABELS) as readonly WeddingField[];

/** The field each part of the draft is shown in; a part no error is about has none. */
const FIELD_OF: Readonly<Partial<Record<keyof WeddingDraft, WeddingField>>> = {
  client: "accountId",
  name: "name",
  dateFrom: "dateFrom",
  dateTo: "dateTo",
  destinationId: "destinationId",
  hotel: "primaryHotelId",
  guests: "guestEstimate",
  leftOut: "link",
  leadId: "projectLeadUserId",
  agreementId: "primaryServiceAgreementId",
  notes: "internalNotes",
};

export const weddingFieldLabel = (field: WeddingField): string => LABELS[field];

/** The first field on the page with an error. */
export function firstFault(errors: WeddingFieldErrors): WeddingField | undefined {
  return ORDER.find((field) => errors[field] !== undefined);
}

/**
 * The server's refusals, each under the field its path begins with ("link.enquiryIds" is what comes with
 * it); one the form has no field for is left out.
 *
 * @example
 * placeRefusals([{ path: "dateTo", message: "This day has passed." }]); // { dateTo: "This day has passed." }
 */
export function placeRefusals(details: readonly ErrorDetail[]): WeddingFieldErrors {
  const placed: WeddingFieldErrors = {};
  for (const { path, message } of details) {
    const field = ORDER.find((name) => name === path?.split(".")[0]);
    if (field && placed[field] === undefined) placed[field] = message;
  }
  return placed;
}

/** The errors left once these parts of the draft change: an edited field waits for the next save. */
export function withoutEdited(
  errors: WeddingFieldErrors,
  edited: Partial<WeddingDraft>,
): WeddingFieldErrors {
  const fields = Object.keys(edited).map((key) => FIELD_OF[key as keyof WeddingDraft]);
  return Object.fromEntries(
    Object.entries(errors).filter(([field]) => !fields.includes(field as WeddingField)),
  );
}
