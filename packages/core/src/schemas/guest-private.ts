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

/** The most the team's form takes of each. */
export const GUEST_NEEDS_MAX = 2_000;
/** What a guest writes from their page is added below what the team wrote (D-365), and the whole is saved again. */
const keptNeed = optionalText(3_000);

/** The whole of one guest's; what is left empty is cleared. */
export const guestNeedsWords = z
  .object({ allergiesText: keptNeed, accessibilityNeeds: keptNeed })
  .strict();
export type GuestNeedsWords = z.infer<typeof guestNeedsWords>;

/**
 * What the team's form sends: the whole, and what it opened with. A guest can write of a need while the form is open,
 * so one that opened with other words is refused (409) and never takes the guest's away.
 */
export const guestNeedsRequest = guestNeedsWords.extend({ was: z.object(needs).strict() }).strict();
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
