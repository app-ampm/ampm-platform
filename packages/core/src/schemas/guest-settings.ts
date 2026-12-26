import { z } from "zod";

import { optionalText, storableText } from "./common";
import { optionalPhone } from "./contact-fields";
import { GUEST_PHONE_REFUSAL } from "./guests";

/*
 * How one wedding asks its guests (D-354): until when, whom they ring, and what else they are asked. A wedding nobody
 * has set asks for nothing but an answer.
 */

export const guestSettings = z
  .object({
    /** The last day to answer. */
    replyBy: z.iso.date().nullable(),
    /** Whom a guest rings, E.164, and when somebody answers ("10 am to 7 pm, Monday to Saturday"). */
    rsvpPhone: z.string().nullable(),
    rsvpHours: z.string().nullable(),
    asksTravel: z.boolean(),
    asksRooms: z.boolean(),
    /** Guests are asked for an identity document (AC-10.9). Only the Super Admin turns it on. */
    asksIdentity: z.boolean(),
    /** Whether AMPM can keep one: its store for them is set up (D-392). */
    canAskIdentity: z.boolean(),
    /** The family reads how many come and what each household said (CP-31, D-377). */
    isShownToFamily: z.boolean(),
  })
  .strict();
export type GuestSettings = z.infer<typeof guestSettings>;

/** The whole of it, as the form sends it. */
export const guestSettingsRequest = z
  .object({
    replyBy: z.iso.date().nullable(),
    rsvpPhone: optionalPhone(GUEST_PHONE_REFUSAL),
    rsvpHours: optionalText(255),
    asksTravel: z.boolean(),
    asksRooms: z.boolean(),
    asksIdentity: z.boolean(),
    isShownToFamily: z.boolean(),
  })
  .strict();
export type GuestSettingsRequest = z.infer<typeof guestSettingsRequest>;
export type GuestSettingsInput = z.input<typeof guestSettingsRequest>;

/** The groups a household can be in, over every wedding (`guests.tiers`). */
export const guestTiers = z.object({
  options: z.array(storableText().min(1).max(60)).max(20),
});
export type GuestTiers = z.infer<typeof guestTiers>;
