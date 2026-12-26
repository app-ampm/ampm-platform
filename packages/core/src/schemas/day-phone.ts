import { z } from "zod";

import { isoDateTime } from "./common";
import { weddingProjectSummary } from "./wedding-projects";

/*
 * What a phone keeps of a wedding for when there is no signal (D-412). The server says which weddings, and the phone
 * lets go of every other one.
 */

const isoDate = z.iso.date();

/** How the phone app serves a wedding's days: when it keeps one, and for how long (configuration `wedding_day.phone`). */
export const dayPhonePolicy = z.object({
  daysBefore: z.number().int().min(0).max(30).default(7),
  daysAfter: z.number().int().min(0).max(14).default(2),
  closesAfterHours: z.number().int().min(12).max(168).default(72),
  /** How long somebody of the team stays signed in on the phone app, as long as they use it (D-415). */
  signInHours: z.number().int().min(12).max(72).default(72),
});
export type DayPhonePolicy = z.infer<typeof dayPhonePolicy>;

/** A wedding to keep, as the list of weddings shows it, and the days it is kept, both of them included. */
export const keptWedding = z
  .object({ wedding: weddingProjectSummary, from: isoDate, until: isoDate })
  .strict();
export type KeptWedding = z.infer<typeof keptWedding>;

export const keptWeddings = z
  .object({
    /** The soonest first. */
    weddings: z.array(keptWedding),
    closesAfterHours: z.number().int().positive(),
    /** When the sign-in this was asked with ends, however much it is used. */
    signInEndsAt: isoDateTime.nullable(),
  })
  .strict();
export type KeptWeddings = z.infer<typeof keptWeddings>;
