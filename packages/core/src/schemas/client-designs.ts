import { z } from "zod";

import { clientApproval } from "./approvals";
import { isoDateTime, uuid } from "./common";
import { designCategory } from "./designs";
import { shownPicture } from "./record-pictures";
import { shownStanding, shownVersionFields } from "./shown-versions";

/*
 * What AMPM designs for a wedding, as its family reads it (CP-28, CP-29, D-337): the versions it was shown, and what it
 * said of each. Never the brief, the team's notes, who works on it, or that a next version is being made. A version
 * AMPM took back, and a design it put away, are not there.
 */

const person = z.object({ id: uuid, name: z.string() }).strict();

/** The version a design stands at, as a card shows it. */
export const clientDesignCurrent = z
  .object({
    ...shownVersionFields,
    /** The last day AMPM asked them to answer by. */
    answerBy: z.iso.date(),
    /** Its first picture, in small and larger; null while it can't be shown. */
    cover: shownPicture.nullable(),
  })
  .strict();
export type ClientDesignCurrent = z.infer<typeof clientDesignCurrent>;

/** One version with its pictures. */
export const clientDesignVersion = z
  .object({
    ...shownVersionFields,
    pictures: z.array(shownPicture),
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
  standing: shownStanding,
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
