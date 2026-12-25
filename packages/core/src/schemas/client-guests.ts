import { z } from "zod";

import { cursorQuery, page, storableText, uuid } from "./common";
import { guestFunction, guestSide, type DietaryPreference } from "./guests";

/*
 * A wedding's guests as its own family reads them (CP-31 to CP-33, D-377): how many come, and what each household said.
 * It is all there is for them: no number, no food, no allergy, no note and nobody's link is in any of it, and nothing is
 * theirs to change (Q7). They read it once AMPM shows it to them, wedding by wedding, and from then on it is live.
 */

const count = z.number().int();

/** What a cook makes a veg plate for: a Jain and a vegan guest are among them. */
export const VEG_DIETS: readonly DietaryPreference[] = ["veg", "jain", "vegan"];

/** One function: how many come to it, and what they eat. */
export const clientGuestFunction = guestFunction
  .extend({
    startTime: z.string().nullable(),
    coming: count,
    /** Of those coming; those who eat something else, or were not asked, are in neither. */
    veg: count,
    nonVeg: count,
    children: count,
  })
  .strict();
export type ClientGuestFunction = z.infer<typeof clientGuestFunction>;

export const clientGuestNumbers = z
  .object({
    /** Each person once: they come to something, to nothing, or have still to say. The three make up the invited. */
    people: z.object({ invited: count, coming: count, notComing: count, waiting: count }).strict(),
    /** Of those coming, by whose guests they are; both sides' and neither's are the others. */
    sides: z.object({ bride: count, groom: count, others: count }).strict(),
    /** Of those coming. */
    children: count,
    /** The households asked to something. */
    households: count,
    /** Those guests can still come to, the soonest first. */
    functions: z.array(clientGuestFunction),
  })
  .strict();
export type ClientGuestNumbers = z.infer<typeof clientGuestNumbers>;

/** Null while AMPM has not shown the family its guests yet. */
export const clientGuests = z.object({ numbers: clientGuestNumbers.nullable() }).strict();
export type ClientGuests = z.infer<typeof clientGuests>;

/** Where a household stands: somebody has still to say, else whether anybody comes. "Maybe" is still to say. */
export const clientHouseholdReply = z.enum(["coming", "waiting", "not_coming"]);
export type ClientHouseholdReply = z.infer<typeof clientHouseholdReply>;

export const clientHousehold = z
  .object({
    id: uuid,
    name: z.string(),
    side: guestSide,
    /** How many of it are asked to something. */
    people: count,
    reply: clientHouseholdReply,
  })
  .strict();
export type ClientHousehold = z.infer<typeof clientHousehold>;

export const clientHouseholdPage = page(clientHousehold);
export type ClientHouseholdPage = z.infer<typeof clientHouseholdPage>;

/** The households by name. The list goes on from the one named by `cursor`. */
export const clientHouseholdQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  /** Words in the household's name or in that of somebody in it. */
  search: storableText().min(1).max(100).optional(),
  reply: clientHouseholdReply.optional(),
});
export type ClientHouseholdQuery = z.infer<typeof clientHouseholdQuery>;

/** One household (CP-32): who is asked, to what, and what they said. */
export const clientHouseholdDetail = clientHousehold
  .extend({
    guests: z.array(
      z
        .object({
          id: uuid,
          name: z.string(),
          /** The functions they are asked to, the soonest first. */
          answers: z.array(
            guestFunction.pick({ id: true, name: true }).extend({ reply: clientHouseholdReply }),
          ),
        })
        .strict(),
    ),
  })
  .strict();
export type ClientHouseholdDetail = z.infer<typeof clientHouseholdDetail>;
