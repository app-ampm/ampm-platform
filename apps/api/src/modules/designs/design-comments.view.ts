import { designPin, type DesignComment } from "@ampm/core";

import type { CommentLine, CommentRow } from "../comments/comments.repository.js";
import { toCommentView } from "../comments/comments.view.js";
import { SAMPLE_DECIDER } from "../projects/sample-team.js";

/** A comment as both sides read it. The sample wedding's are its invented family's, whoever wrote them down. */
export function toDesignComment(row: CommentRow, isSample = false): DesignComment {
  const { author, ...view } = toCommentView(row);
  return {
    ...view,
    author: isSample ? { ...author, name: SAMPLE_DECIDER.name } : author,
    pin: designPin.safeParse(row.annotationJson).data ?? null,
    replyTo: row.parentCommentId,
  };
}

/** How many comments on a version have the family's words last; `lines` are the oldest first, of any versions. */
export function unansweredIn(versionId: string, lines: readonly CommentLine[]): number {
  const isLastTheirs = new Map<string, boolean>();
  for (const { id, entityId, parentCommentId, author } of lines) {
    if (entityId === versionId) {
      isLastTheirs.set(parentCommentId ?? id, author.userType !== "staff");
    }
  }
  return [...isLastTheirs.values()].filter(Boolean).length;
}
