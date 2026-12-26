import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { shift } from "./roster";
import { dayFunction } from "./wedding-day";

/*
 * What is on today at the weddings somebody opens, and what of it is theirs (TW-01, D-421), on the team's first page.
 */

/** The next moment the reader calls at a function that goes on. */
export const nextCall = z
  .object({ id: uuid, functionId: uuid, title: z.string(), startsAt: isoDateTime })
  .strict();
export type NextCall = z.infer<typeof nextCall>;

export const weddingToday = z
  .object({
    wedding: z.object({ id: uuid, name: z.string() }).strict(),
    /** Those of today, and any that still goes on from the night before. */
    functions: z.array(dayFunction),
    /** The reader's own times that touch today, once they were sent them. */
    shifts: z.array(shift),
    call: nextCall.nullable(),
  })
  .strict();
export type WeddingToday = z.infer<typeof weddingToday>;

export const teamToday = z.object({ weddings: z.array(weddingToday) }).strict();
export type TeamToday = z.infer<typeof teamToday>;
