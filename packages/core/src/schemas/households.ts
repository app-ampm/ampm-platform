import { z } from "zod";

import { isoDateTime, optionalText, storableText, uuid } from "./common";
import { guest, guestCreateRequest, guestFunction, guestSide, guestSource } from "./guests";

/*
 * A household: the people of a wedding who are invited, written to and answer together (module J, TW-51, D-354).
 * It always has at least one guest, and exactly one of them is its main contact.
 */

/** What AMPM writes to a household in. */
export const householdLanguage = z.enum(["en", "hi"]);
export type HouseholdLanguage = z.infer<typeof householdLanguage>;

export const HOUSEHOLD_GUESTS_MAX = 50;
/** The most people a household may be allowed to add by itself. */
export const HOUSEHOLD_ALLOWANCE_MAX = 20;

/** Who of the family put a household on the list. */
export const householdInvitedBy = z.object({ id: uuid, name: z.string() }).strict();
export type HouseholdInvitedBy = z.infer<typeof householdInvitedBy>;

export const household = z
  .object({
    id: uuid,
    projectId: uuid,
    name: z.string(),
    side: guestSide,
    /** One of AMPM's guest groups (`guests.tiers`), as it was named when it was chosen. */
    tier: z.string().nullable(),
    language: householdLanguage,
    /** How many people the household may add by itself when it answers. */
    maxAdditionalGuests: z.number().int(),
    /** Whether it said yes to messages on WhatsApp (U-10); by email otherwise, or by hand. */
    takesWhatsapp: z.boolean(),
    invitedBy: householdInvitedBy.nullable(),
    source: guestSource,
    /** The main contact first, then in the order they were added. */
    guests: z.array(guest),
    updatedAt: isoDateTime,
  })
  .strict();
export type Household = z.infer<typeof household>;

/** What the household's form offers. */
export const householdOptions = z
  .object({
    tiers: z.array(z.string()),
    invitedBy: z.array(householdInvitedBy),
    /** The functions guests can be asked to, the soonest first; none for whoever may not see who is asked. */
    functions: z.array(guestFunction),
  })
  .strict();
export type HouseholdOptions = z.infer<typeof householdOptions>;

const writeFields = {
  name: storableText().min(1).max(255),
  side: guestSide,
  tier: optionalText(60),
  language: householdLanguage,
  maxAdditionalGuests: z.number().int().min(0).max(HOUSEHOLD_ALLOWANCE_MAX),
  invitedByContactId: uuid.nullable(),
  /** Only when somebody of the household said yes, or took it back. */
  takesWhatsapp: z.boolean(),
};

/** A household with its people. The first of them is its main contact. */
export const householdCreateRequest = z
  .object({
    ...writeFields,
    tier: writeFields.tier.default(null),
    language: writeFields.language.default("en"),
    maxAdditionalGuests: writeFields.maxAdditionalGuests.default(0),
    invitedByContactId: writeFields.invitedByContactId.default(null),
    takesWhatsapp: writeFields.takesWhatsapp.default(false),
    guests: z.array(guestCreateRequest).min(1).max(HOUSEHOLD_GUESTS_MAX),
  })
  .strict();
export type HouseholdCreateRequest = z.infer<typeof householdCreateRequest>;
export type HouseholdCreateInput = z.input<typeof householdCreateRequest>;

/** A change of the household itself; its people are changed one by one. */
export const householdUpdateRequest = z
  .object(writeFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type HouseholdUpdateRequest = z.infer<typeof householdUpdateRequest>;
export type HouseholdUpdateInput = z.input<typeof householdUpdateRequest>;

export const householdRemovedResponse = z.object({ id: uuid, removed: z.literal(true) }).strict();
export type HouseholdRemovedResponse = z.infer<typeof householdRemovedResponse>;
