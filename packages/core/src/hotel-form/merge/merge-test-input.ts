import { hotelFormRevisionAnswers } from "../../schemas/hotel-form-revision";
import { EMPTY_HOTEL_REVIEW_DRAFT } from "../../schemas/hotel-form-merge";
import type { MergeContact, MergeInput } from "./merge-types";

/*
 * Test fixtures for the merge planner's tests. Core has no Node, so the tests hash with eight seeded
 * FNV-1a passes (64 hex characters, as a SHA-256 is): the planner only needs a stable, distinct hash; the
 * API passes Node's SHA-256. Not exported from the package.
 */

function fnv1a(text: string, seed: number): string {
  let hash = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < text.length; i += 1)
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

const sha256 = (text: string): string =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => fnv1a(text, seed)).join("");

type SectionAnswers = Partial<Record<keyof MergeInput["answers"], Record<string, unknown>>>;

/** A revision's answers: every section saved, each with the answers given (none by default). */
export function answersOf(given: SectionAnswers = {}): MergeInput["answers"] {
  const keys = [
    "property",
    "contact",
    "rooms",
    "venues",
    "booking_terms",
    "food_beverage",
    "fact_sheet_media",
  ] as const;
  return hotelFormRevisionAnswers.parse(
    Object.fromEntries(
      keys.map((key) => [key, { schemaVersion: 1, noChanges: false, answers: given[key] ?? {} }]),
    ),
  );
}

export const CONTACT_ID = "0190a3b4-0000-7000-8000-000000000001";

/** The hotel's one live contact: the primary, with a phone and an email. */
export const STORED_CONTACT: MergeContact = {
  id: CONTACT_ID,
  name: "Asha Rao",
  roleTitle: "Sales manager",
  phone: "+911412345678",
  email: "asha@lakehotel.example",
  isPrimary: true,
  updatedAt: "2026-12-01T10:00:00.123Z",
};

/** A merge input for an existing active hotel, with nothing decided; override what a test needs. */
export function inputOf(overrides: Partial<MergeInput> = {}): MergeInput {
  return {
    revision: 1,
    answersHash: "a".repeat(64),
    submittedAt: "2026-12-10T09:00:00.000Z",
    answers: answersOf(),
    photoPermission: "yes",
    hotel: { id: "0190a3b4-0000-7000-8000-0000000000aa", status: "active", fields: {} },
    contacts: [],
    rooms: [],
    venues: [],
    files: [],
    showableHashes: [],
    confirmations: [],
    draft: EMPTY_HOTEL_REVIEW_DRAFT,
    newHotelChecks: { hasDestination: true, isSlugTaken: false },
    hash: sha256,
    ...overrides,
  };
}
