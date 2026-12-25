import { z } from "zod";

import { optionalText, uuid } from "./common";

/*
 * The two parts of a guest that few people read, each with a permission, a route and a model of its own (AC-10.7,
 * D-354), so neither is ever sent beside the guest, blank or flagged. Neither is in a list, a file or the history.
 */

/** What a guest is allergic to, and what helps them get about. SENSITIVE-GUEST: `guests.guest_sensitive_fields`. */
const needs = { allergiesText: z.string().nullable(), accessibilityNeeds: z.string().nullable() };

export const guestNeeds = z.object({ guestId: uuid, ...needs }).strict();
export type GuestNeeds = z.infer<typeof guestNeeds>;

/** Everyone of a household who has told AMPM of something. */
export const householdNeeds = z.object({ guests: z.array(guestNeeds) }).strict();
export type HouseholdNeeds = z.infer<typeof householdNeeds>;

/** The whole of one guest's, as the form sends it: what is left empty is cleared. */
export const guestNeedsRequest = z
  .object({ allergiesText: optionalText(2_000), accessibilityNeeds: optionalText(2_000) })
  .strict();
export type GuestNeedsRequest = z.infer<typeof guestNeedsRequest>;

/** What only the team reads. RESTRICTED-NOTES: `guests.guest_internal_notes`. */
export const guestNotes = z.object({ guestId: uuid, internalNotes: z.string() }).strict();
export type GuestNotes = z.infer<typeof guestNotes>;

/** The note on a household, and those on its people. */
export const householdNotes = z
  .object({ internalNotes: z.string().nullable(), guests: z.array(guestNotes) })
  .strict();
export type HouseholdNotes = z.infer<typeof householdNotes>;

/** The whole of one note, on a household or on a guest; empty clears it. */
export const guestNotesRequest = z.object({ internalNotes: optionalText(10_000) }).strict();
export type GuestNotesRequest = z.infer<typeof guestNotesRequest>;
