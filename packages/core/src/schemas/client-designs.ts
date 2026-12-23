import { z } from "zod";

import { clientApproval } from "./approvals";
import { isoDateTime, uuid } from "./common";
import { designCategory, designVersionStatus } from "./designs";

/*
 * What AMPM designs for a wedding, as its family reads it (CP-28, CP-29, D-337): the versions it was shown, and what it
 * said of each. Never the brief, the team's notes, who works on it, or that a next version is being made. A version
 * AMPM took back, and a design it put away, are not there.
 */

/** Where a design stands for the family: theirs to decide, with AMPM to change, or agreed. */
export const clientDesignStanding = z.enum(["waiting", "in_progress", "approved"]);
export type ClientDesignStanding = z.infer<typeof clientDesignStanding>;

/** Where one version stands: a draft and one that was taken back are never sent. */
export const clientDesignVersionStatus = designVersionStatus.exclude(["draft", "withdrawn"]);
export type ClientDesignVersionStatus = z.infer<typeof clientDesignVersionStatus>;

const person = z.object({ id: uuid, name: z.string() }).strict();

/** One picture of a version, behind 15-minute links. */
export const clientDesignPicture = z
  .object({
    id: uuid,
    caption: z.string().nullable(),
    thumbnailUrl: z.string(),
    webUrl: z.string(),
  })
  .strict();
export type ClientDesignPicture = z.infer<typeof clientDesignPicture>;

const versionFields = {
  id: uuid,
  versionNumber: z.number().int().positive(),
  status: clientDesignVersionStatus,
  /** What it shows, or what changed, in AMPM's words. */
  summary: z.string().nullable(),
  /** When they were shown it, and by whom at AMPM. */
  shared: z.object({ at: isoDateTime, by: person }).strict(),
  /** What the family said, in the words of whoever settled it; null while they have not answered. */
  answer: z
    .object({ at: isoDateTime, by: person, comment: z.string().nullable() })
    .strict()
    .nullable(),
};

/** The version a design stands at, as a card shows it. */
export const clientDesignCurrent = z
  .object({
    ...versionFields,
    /** The last day AMPM asked them to answer by. */
    answerBy: z.iso.date(),
    /** Its first picture, in small and larger; null while it can't be shown. */
    cover: clientDesignPicture.nullable(),
  })
  .strict();
export type ClientDesignCurrent = z.infer<typeof clientDesignCurrent>;

/** One version with its pictures. */
export const clientDesignVersion = z
  .object({
    ...versionFields,
    pictures: z.array(clientDesignPicture),
    /** Whether the reader may write about it now: it is the newest they were shown, and their wedding is under way. */
    canComment: z.boolean(),
  })
  .strict();
export type ClientDesignVersion = z.infer<typeof clientDesignVersion>;

const designFields = {
  id: uuid,
  title: z.string(),
  category: designCategory,
  /** The one of their functions it is for; null when it is for all of the wedding. */
  function: person.extend({ typeKey: z.string() }).strict().nullable(),
  standing: clientDesignStanding,
  /** When they were last shown something of it, or answered. */
  changedAt: isoDateTime,
};

/** One design as a card. */
export const clientDesignItem = z
  .object({ ...designFields, current: clientDesignCurrent })
  .strict();
export type ClientDesignItem = z.infer<typeof clientDesignItem>;

/** Every design they were shown: those that wait for them first, the soonest at the top. */
export const clientDesignList = z.object({ items: z.array(clientDesignItem) }).strict();
export type ClientDesignList = z.infer<typeof clientDesignList>;

/** One design with every version they were shown, the newest first. */
export const clientDesignDetail = z
  .object({
    ...designFields,
    versions: z.array(clientDesignVersion).min(1),
    /** What they are asked about the version it stands at, and what was said; null for a demo's sample. */
    approval: clientApproval.nullable(),
  })
  .strict();
export type ClientDesignDetail = z.infer<typeof clientDesignDetail>;
