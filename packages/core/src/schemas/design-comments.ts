import { z } from "zod";

import { cursorQuery, page, uuid } from "./common";
import { proposalCommentBody, proposalCommentView } from "./proposal-comments";

/*
 * What a family and AMPM say to each other about one version of a design (CP-29, TW-40, AC-09.5, D-337): a comment on
 * all of it, or on a place in one of its pictures, and the replies under it. CLIENT-class throughout. The team's own
 * notes on the same version are another model on another route (`clientRequestNote`), and are never among these.
 */

/** A place across or down a picture, from 0 at its left or top edge to 1 at the other. */
const share = z.number().min(0).max(1);

/** Where on a version a comment points: one of its pictures, and the place in it. */
export const designPin = z.object({ pictureId: uuid, x: share, y: share }).strict();
export type DesignPin = z.infer<typeof designPin>;

/** One comment, or a reply to one. */
export const designComment = proposalCommentView
  .extend({
    /** Null for a comment on the whole version, and for every reply. */
    pin: designPin.nullable(),
    /** The comment it answers, which is never a reply itself; null for a comment of its own. */
    replyTo: uuid.nullable(),
  })
  .strict();
export type DesignComment = z.infer<typeof designComment>;

/** Everything said about a version, the oldest first, so a reply always comes after what it answers. */
export const designCommentPage = page(designComment);
export type DesignCommentPage = z.infer<typeof designCommentPage>;

export const designCommentListQuery = cursorQuery.extend({ cursor: uuid.optional() });
export type DesignCommentListQuery = z.infer<typeof designCommentListQuery>;

/** What either side writes: on the whole version, on a place in a picture, or in reply. */
export const designCommentCreate = z
  .object({
    body: proposalCommentBody,
    pin: designPin.nullable().default(null),
    replyTo: uuid.nullable().default(null),
  })
  .strict()
  .refine(({ pin, replyTo }) => pin === null || replyTo === null, {
    message: "A reply stands under its comment, and points nowhere itself",
    path: ["pin"],
  });
export type DesignCommentCreate = z.infer<typeof designCommentCreate>;
export type DesignCommentInput = z.input<typeof designCommentCreate>;

/** One comment with what was said under it. */
export interface DesignThread {
  readonly comment: DesignComment;
  /** The number on its pin; null for one that points nowhere. */
  readonly number: number | null;
  readonly replies: readonly DesignComment[];
}

/**
 * The comments of a version with their replies under them. A pin has the same number for the family and for AMPM: they
 * are counted in the order they were put there, over all of the version's pictures.
 *
 * @example
 * designThreads(comments).map(({ number }) => number); // [1, null, 2]
 */
export function designThreads(comments: readonly DesignComment[]): DesignThread[] {
  let pins = 0;
  return comments
    .filter(({ replyTo }) => replyTo === null)
    .map((comment) => ({
      comment,
      number: comment.pin === null ? null : (pins += 1),
      replies: comments.filter(({ replyTo }) => replyTo === comment.id),
    }));
}

/**
 * Whether AMPM has still to answer: the family had the last word under a comment.
 *
 * @example
 * designThreads(comments).filter(awaitsAmpm).length; // 1
 */
export const awaitsAmpm = ({ comment, replies }: DesignThread): boolean =>
  (replies.at(-1) ?? comment).author.side === "client";
