import { z } from "zod";

import { isoDateTime, uuid } from "./common";

/*
 * What AMPM works on version by version and asks a family about: a design (D-336), an invitation (D-338). One version is
 * in the making at a time; once the family is shown it, it stays as it is, and its question is about it alone.
 */

/** Where one version stands (permission-matrix §7). `shared` waits for the family. */
export const versionStatus = z.enum([
  "draft",
  "shared",
  "revision_requested",
  "approved",
  "rejected",
  "superseded",
  "withdrawn",
]);
export type VersionStatus = z.infer<typeof versionStatus>;

const person = z.object({ id: uuid, name: z.string() }).strict();

const answer = z
  .object({ at: isoDateTime, by: person, comment: z.string().nullable() })
  .strict()
  .nullable();

/** What the team reads of any version. */
export const teamVersionFields = {
  id: uuid,
  versionNumber: z.number().int().positive(),
  status: versionStatus,
  /** What it shows, or what changed, in the words the family reads. */
  summary: z.string().nullable(),
  /** When the family was shown it, and by whom; null for a draft. */
  shared: z.object({ at: isoDateTime, by: person }).strict().nullable(),
  /** The question it is, or was, to the family; null for a draft. */
  approvalId: uuid.nullable(),
  /** The last day the family was asked to answer by; null for a draft. */
  answerBy: z.iso.date().nullable(),
  /** What the family said, in the words of whoever settled it; null while they have not answered. */
  answer,
};

/** Where one version stands for the family: a draft and one that was taken back are never sent. */
export const shownVersionStatus = versionStatus.exclude(["draft", "withdrawn"]);
export type ShownVersionStatus = z.infer<typeof shownVersionStatus>;

/** What the family reads of any version it was shown. */
export const shownVersionFields = {
  id: uuid,
  versionNumber: z.number().int().positive(),
  status: shownVersionStatus,
  /** What it shows, or what changed, in AMPM's words. */
  summary: z.string().nullable(),
  /** When they were shown it, and by whom at AMPM. */
  shared: z.object({ at: isoDateTime, by: person }).strict(),
  /** What the family said, in the words of whoever settled it; null while they have not answered. */
  answer,
};

/** What every version a family was shown says of itself, whatever it is a version of. */
export type ShownVersion = z.infer<z.ZodObject<typeof shownVersionFields>>;

/** Where the record stands for the family: theirs to decide, with AMPM to change, or agreed. */
export const shownStanding = z.enum(["waiting", "in_progress", "approved"]);
export type ShownStanding = z.infer<typeof shownStanding>;

/** Show a draft to the family and ask for their answer, by a day AMPM may choose. */
export const versionShareRequest = z.object({ answerBy: z.iso.date().optional() }).strict();
export type VersionShareRequest = z.infer<typeof versionShareRequest>;
