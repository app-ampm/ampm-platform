import { z } from "zod";

import { uuid } from "./common";
import { guestNeeds } from "./guest-private";
import { dietaryPreference, guest, guestFunction } from "./guests";

/*
 * How many people come to each function of a wedding (TW-52, AC-11.5, AC-11.6, D-359). Every number is counted from the
 * answers when it is asked for and none is stored, so the same answers give the same numbers on every page.
 */

const count = z.number().int();

/** One function: how many are asked, what they answered, and what those who come will eat. */
export const functionHeadcount = guestFunction
  .extend({
    /** On the clock where the wedding is, "19:30"; null while nobody has set it. */
    startTime: z.string().nullable(),
    invited: count,
    coming: count,
    notComing: count,
    /** The team's own word for somebody who isn't sure. Never counted as coming. */
    maybe: count,
    noReply: count,
    /** Of those coming. Only the kinds of food somebody eats; `null` is a guest nobody has asked. */
    diets: z.array(z.object({ diet: dietaryPreference.nullable(), guests: count }).strict()),
    /** Of those coming. */
    children: count,
    infants: count,
  })
  .strict();
export type FunctionHeadcount = z.infer<typeof functionHeadcount>;

export const guestHeadcount = z
  .object({
    /** Those guests can still come to, the soonest first. */
    functions: z.array(functionHeadcount),
    /** People asked to anything; those who come to at least one; those with an answer still open, or a "maybe". */
    people: z.object({ invited: count, coming: count, waiting: count }).strict(),
    /** The households they are in, and those with an answer still open. */
    households: z.object({ invited: count, waiting: count }).strict(),
  })
  .strict();
export type GuestHeadcount = z.infer<typeof guestHeadcount>;

/** Somebody who comes and has told AMPM of an allergy, or of what helps them get about. SENSITIVE-GUEST. */
export const comingGuestNeeds = guestNeeds
  .extend({
    ...guest.pick({ salutation: true, firstName: true, lastName: true }).shape,
    household: z.object({ id: uuid, name: z.string() }).strict(),
    /** The functions they come to, the soonest first. */
    comingTo: z.array(uuid),
  })
  .strict();
export type ComingGuestNeeds = z.infer<typeof comingGuestNeeds>;

export const headcountNeeds = z.object({ guests: z.array(comingGuestNeeds) }).strict();
export type HeadcountNeeds = z.infer<typeof headcountNeeds>;
