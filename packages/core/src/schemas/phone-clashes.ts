import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { phoneChange, phoneChangeOutcome } from "./phone-changes";

/*
 * What phones sent that AMPM didn't take, for whoever runs the wedding (AC-33.3, D-415): somebody else was faster, or it
 * couldn't be done. Whoever made it was told on their phone.
 */

export const phoneClash = z
  .object({
    id: uuid,
    /** Clashed: somebody else was faster, and theirs stands. */
    outcome: phoneChangeOutcome.exclude(["applied"]),
    madeBy: z.object({ id: uuid, name: z.string() }).strict(),
    /** When it was done on the phone, and when AMPM heard of it. */
    happenedAt: isoDateTime,
    heardAt: isoDateTime,
    /** What the check, the moment, the incident, the task or the household is called; null where it is gone. */
    of: z.string().nullable(),
    /** As the phone sent it, words and all; null where this version doesn't know it. */
    change: phoneChange.nullable(),
    /** Where the record stood, or who had it, when this clashed. */
    stands: z.string().nullable(),
    /** What whoever made it was told. */
    message: z.string().nullable(),
  })
  .strict();
export type PhoneClash = z.infer<typeof phoneClash>;

/** As many as are shown at once. Those behind them come up as somebody looks at these. */
export const PHONE_CLASHES_AT_ONCE = 100;

/**
 * As many of one person's as wait to be looked at on a wedding, of either outcome: a phone that sends more says nothing
 * new, and nobody fills the list for everybody else. Whoever made a change is told of it on their phone either way.
 */
export const PHONE_CLASHES_EACH = 50;

/** The ones nobody has looked at yet: those somebody else was faster with first, and of each the last AMPM heard of. */
export const weddingPhoneClashes = z.object({ clashes: z.array(phoneClash) }).strict();
export type WeddingPhoneClashes = z.infer<typeof weddingPhoneClashes>;
