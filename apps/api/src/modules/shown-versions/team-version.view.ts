import type { TeamPicture, VersionStatus } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { RecordPicture } from "../media/record-pictures.service.js";
import type { VersionRow } from "./version.types.js";

/*
 * What the team reads of every version, a design's or an invitation's. Nothing here is sent to a client: the family's
 * own model is in `shown-version.view.ts`.
 */

/** What the one who settled it said; an answer is written once, by one person each. */
export function answerTo({ decidedAt, decider, approval }: VersionRow) {
  if (!decidedAt || !decider) return null;
  const said = approval?.decisions.find(({ approverUserId }) => approverUserId === decider.id);
  return { at: decidedAt.toISOString(), by: decider, comment: said?.comment ?? null };
}

export const toTeamVersion = (row: VersionRow) => ({
  id: row.id,
  versionNumber: row.versionNumber,
  status: row.status,
  summary: row.summary,
  shared: row.sharedAt && row.sender && { at: row.sharedAt.toISOString(), by: row.sender },
  approvalId: row.approvalId,
  answerBy: row.approval && isoDay(row.approval.answerBy),
  answer: answerTo(row),
});

export const toTeamPicture = ({ ownerId: _, ...picture }: RecordPicture): TeamPicture => picture;

/** The pictures of one version among those of several. */
export const picturesIn = (pictures: readonly RecordPicture[], versionId: string): TeamPicture[] =>
  pictures.filter(({ ownerId }) => ownerId === versionId).map(toTeamPicture);

/** A record of the list, as far as its place in it goes. */
interface Listed {
  readonly versions: readonly {
    readonly status: VersionStatus;
    readonly sharedAt: Date | null;
  }[];
}

/**
 * Those the family is deciding on first, whoever has waited longest at the top; those put away last. Those that stand
 * equal keep the order they were read in.
 *
 * @example
 * forTheTeam(designs, ({ status }) => status === "archived");
 */
export function forTheTeam<Row extends Listed>(
  rows: readonly Row[],
  isPutAway: (row: Row) => boolean,
): Row[] {
  const waitingSince = (row: Row): number => {
    if (isPutAway(row)) return Number.POSITIVE_INFINITY;
    const shared = row.versions.find(({ status }) => status === "shared");
    return shared?.sharedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  };
  return [...rows].sort((a, b) => {
    const [first, second] = [waitingSince(a), waitingSince(b)];
    return first === second ? 0 : first - second;
  });
}
