import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";

/*
 * What becomes of a closed wedding once its family's time to read it is over (module F, phase 4 slice 6e, Q23, R19, D-429):
 * the Project Manager asks to archive it, a Super Admin does or says not yet, and can let the family read it once more. None
 * of it deletes anything. All of it is the team's own but the last contract, which is what the family still sees.
 */

export const ARCHIVING_REASON_MAX = 255;

/** Who did it and when; the name is null once their login is gone. */
const done = z.object({ by: z.string().nullable(), at: isoDateTime });
const doneWithWhy = done.extend({ reason: z.string() });

/** `GET /projects-admin/weddings/:projectId/archiving` */
export const weddingArchiving = z.object({
  /** The last day its family reads it; null until it is closed. */
  readUntil: z.iso.date().nullable(),
  /** Whether that day is still to come, or is today. */
  isReading: z.boolean(),
  archived: done.nullable(),
  /** Somebody asked for it to be archived, and nobody has answered. */
  asked: done.nullable(),
  /** The Super Admin's "not yet"; null once somebody asks again. */
  refused: doneWithWhy.nullable(),
  /** The family was let in again after its time, and why. */
  again: doneWithWhy.nullable(),
  /** For how many days they would be let in now. */
  againDays: z.number().int().positive(),
});
export type WeddingArchiving = z.infer<typeof weddingArchiving>;

/** Why it isn't archived yet, or why its family reads it again. */
export const archivingReason = z
  .object({ reason: storableText().trim().min(1, "Say why").max(ARCHIVING_REASON_MAX) })
  .strict();
export type ArchivingReason = z.infer<typeof archivingReason>;

/** `GET /projects/past-weddings`: a client's own weddings that are not open to them any more, the latest first. */
export const pastWeddings = z.object({
  items: z.array(z.object({ id: uuid, name: z.string(), readUntil: z.iso.date() })),
});
export type PastWeddings = z.infer<typeof pastWeddings>;
