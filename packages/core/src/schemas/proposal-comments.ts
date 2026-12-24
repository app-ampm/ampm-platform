import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common.js";

/*
 * The comment thread on a hotel proposal (CP-10, W5 slice 5d, D-228): the client and AMPM's Hotel team
 * talk about one version. Every comment here is client-visible (`comments.is_internal` false); the
 * team's private notes stay on the enquiry. Kept in the Module I `comments` table. The conversation on a
 * vendor of a wedding (CP-27, D-333) is carried by the same models.
 */

/** The longest comment either side may write. */
export const PROPOSAL_COMMENT_MAX = 10_000;

/** Who wrote a comment, as both sides see it: their name, and whether they are the client or AMPM. */
export const proposalCommentAuthor = z
  .object({ name: z.string().nullable(), side: z.enum(["client", "ampm"]) })
  .strict();
export type ProposalCommentAuthor = z.infer<typeof proposalCommentAuthor>;

/** One comment: CLIENT-class throughout (the body, the author's name and side, when). */
export const proposalCommentView = z
  .object({ id: uuid, body: z.string(), author: proposalCommentAuthor, createdAt: isoDateTime })
  .strict();
export type ProposalCommentView = z.infer<typeof proposalCommentView>;

/** The thread, oldest first, cursor-paginated forward. */
export const proposalCommentPage = page(proposalCommentView);
export type ProposalCommentPage = z.infer<typeof proposalCommentPage>;

export const proposalCommentListQuery = cursorQuery.extend({ cursor: uuid.optional() });
export type ProposalCommentListQuery = z.infer<typeof proposalCommentListQuery>;

/** What either side writes: some words, and not a book of them. */
export const proposalCommentBody = z.string().trim().min(1).max(PROPOSAL_COMMENT_MAX);

export const proposalCommentCreate = z.object({ body: proposalCommentBody }).strict();
export type ProposalCommentCreate = z.infer<typeof proposalCommentCreate>;
