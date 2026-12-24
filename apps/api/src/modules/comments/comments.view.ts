import type { ProposalCommentView } from "@ampm/core";

import type { CommentRow } from "./comments.repository.js";

/** A comment as both sides see it: who wrote it is a name and a side, never their user id. */
export function toCommentView(row: CommentRow): ProposalCommentView {
  return {
    id: row.id,
    body: row.body,
    author: { name: row.author.name, side: row.author.userType === "staff" ? "ampm" : "client" },
    createdAt: row.createdAt.toISOString(),
  };
}
