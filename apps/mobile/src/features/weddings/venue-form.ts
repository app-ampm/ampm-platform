import {
  externalVenueCreateRequest,
  VENUE_PHONE_REFUSAL,
  type ExternalVenue,
  type ExternalVenueCreateInput,
  type ExternalVenueUpdateInput,
} from "@ampm/core";

import {
  changedEntries,
  intOrNull,
  isWholeNumber,
  numberToText,
  textOrNull,
  withoutNul,
} from "@/features/hotels-admin/hotel-form-fields";

/*
 * What the form for a venue outside the wedding's hotels holds and sends (D-311). Its phone is checked by
 * the rule the API stores it by. No fetching, no rendering.
 */

export interface VenueDraft {
  readonly name: string;
  readonly address: string;
  readonly capacity: string;
  readonly contactName: string;
  readonly contactPhone: string;
  readonly notes: string;
}

export type VenueField = "name" | "capacity" | "contactPhone";
export type VenueErrors = Readonly<Record<VenueField, string | undefined>>;

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const VENUE_FIELD_LABELS: Readonly<Record<VenueField, string>> = {
  name: "Name",
  capacity: "How many it holds",
  contactPhone: "Their phone",
};
export const VENUE_FIELD_ORDER: readonly VenueField[] = ["name", "capacity", "contactPhone"];

const MOST_PEOPLE = 100_000;

export function draftFromVenue(venue: ExternalVenue | null): VenueDraft {
  return {
    name: venue?.name ?? "",
    address: venue?.address ?? "",
    capacity: numberToText(venue?.capacity ?? null),
    contactName: venue?.contact?.name ?? "",
    contactPhone: venue?.contact?.phone ?? "",
    notes: venue?.notes ?? "",
  };
}

const isCapacity = (typed: string): boolean =>
  isWholeNumber(typed) && Number(typed) >= 1 && Number(typed) <= MOST_PEOPLE;

const isPhone = (phone: string): boolean =>
  externalVenueCreateRequest.shape.contactPhone.safeParse(withoutNul(phone)).success;

export function checkVenue(draft: VenueDraft): VenueErrors {
  const { name, capacity, contactPhone } = draft;
  return {
    name: textOrNull(withoutNul(name)) === null ? "Give the venue a name" : undefined,
    capacity:
      capacity.trim() === "" || isCapacity(capacity)
        ? undefined
        : "Enter a whole number, such as 400",
    contactPhone: isPhone(contactPhone) ? undefined : VENUE_PHONE_REFUSAL,
  };
}

/** What a new venue sends, once the draft has passed its checks: blanks as nothing. */
export function venueBody(draft: VenueDraft): ExternalVenueCreateInput {
  const text = (value: string) => textOrNull(withoutNul(value));
  return {
    name: withoutNul(draft.name).trim(),
    address: text(draft.address),
    capacity: intOrNull(draft.capacity),
    contactName: text(draft.contactName),
    contactPhone: text(draft.contactPhone),
    notes: text(draft.notes),
  };
}

/**
 * What an edit sends: only what changed since the sheet opened. Empty when nothing did.
 *
 * @example
 * venueChanges({ ...draftFromVenue(venue), capacity: "400" }, venue); // { capacity: 400 }
 */
export const venueChanges = (draft: VenueDraft, venue: ExternalVenue): ExternalVenueUpdateInput =>
  changedEntries(venueBody(draft), venueBody(draftFromVenue(venue)));
