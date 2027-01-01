import type { DesignComment, DesignThread } from "@ampm/core";
import type { PicturePinSpec } from "@ampm/ui";

import { spokenAuthor, type ThreadSide } from "@/features/consultancy/proposal.format";
import { dayWords } from "@/features/requests/requests.format";

/* The comments on a version of a design, as its family and the team both read them (CP-29, TW-40, D-337). */

/** Whoever wrote it, by their first name; the side they are on for someone whose name isn't kept. */
export const writtenBy = ({ author }: DesignComment): string =>
  author.name?.trim().split(/\s+/)[0] || (author.side === "ampm" ? "AMPM" : "the family");

/** Under a comment as the team reads it, who wrote it and when: "Ananya, today", "Chitra from AMPM, 26 December". */
export const saidOn = (comment: DesignComment, now: Date): string => {
  const isOurs = comment.author.side === "ampm" && comment.author.name;
  return `${writtenBy(comment)}${isOurs ? " from AMPM" : ""}, ${dayWords(comment.createdAt, now)}`;
};

/**
 * The pins on one picture of a version, each with the number its words have beside it.
 *
 * @example
 * pinsOn(threads, picture.id, "client")[0]?.label; // "Comment 1. Kabir said: More lanterns here."
 */
export const pinsOn = (
  threads: readonly DesignThread[],
  pictureId: string | undefined,
  reader: ThreadSide,
): readonly PicturePinSpec[] =>
  threads.flatMap(({ comment, number }) => {
    const { id, pin, body } = comment;
    if (number === null || pin === null || pin.pictureId !== pictureId) return [];
    const label = `Comment ${number}. ${spokenAuthor(comment, reader)}: ${body}`;
    return [{ id, number, x: pin.x, y: pin.y, label }];
  });
