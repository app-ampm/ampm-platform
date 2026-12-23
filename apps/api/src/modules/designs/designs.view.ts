import type {
  DesignCurrentVersion,
  DesignDetail,
  DesignListItem,
  DesignPicture,
  DesignVersion,
} from "@ampm/core";
import { designCurrent } from "@ampm/policy";

import { isoDay } from "../../db/stored-times.js";
import type { RecordCover, RecordPicture } from "../media/record-pictures.service.js";
import type { DesignRow, DesignVersionRow } from "./designs.repository.js";

/*
 * A wedding's designs as the team reads them (TW-40, D-336). The family's model comes with its own pages: nothing
 * here is sent to a client.
 */

/** What stands beside a design's versions and is kept elsewhere. */
export interface BesideVersions {
  /** How many notes the team left on each version; one with none is not there. */
  readonly notes: ReadonlyMap<string, number>;
  readonly covers: ReadonlyMap<string, RecordCover>;
}

/** What the one who settled it said; an answer is written once, by one person each. */
function answerTo({ decidedAt, decider, approval }: DesignVersionRow): DesignVersion["answer"] {
  if (!decidedAt || !decider) return null;
  const said = approval?.decisions.find(({ approverUserId }) => approverUserId === decider.id);
  return { at: decidedAt.toISOString(), by: decider, comment: said?.comment ?? null };
}

const versionFields = (row: DesignVersionRow, notes: BesideVersions["notes"]) => ({
  id: row.id,
  versionNumber: row.versionNumber,
  status: row.status,
  summary: row.summary,
  shared: row.sharedAt && row.sender && { at: row.sharedAt.toISOString(), by: row.sender },
  approvalId: row.approvalId,
  noteCount: notes.get(row.id) ?? 0,
  answerBy: row.approval && isoDay(row.approval.answerBy),
  answer: answerTo(row),
});

const designFields = ({ weddingFunction: fn, ...row }: DesignRow) => ({
  id: row.id,
  title: row.title,
  category: row.category,
  function: fn && { id: fn.id, name: fn.name, typeKey: fn.functionType.typeKey },
  status: row.status,
  owner: row.owner,
  brief: row.briefText,
  isShownToFamily: row.clientVisible,
  updatedAt: row.updatedAt.toISOString(),
});

export function toDesignItem(row: DesignRow, { notes, covers }: BesideVersions): DesignListItem {
  const version = designCurrent(row.versions);
  const current: DesignCurrentVersion | null = version && {
    ...versionFields(version, notes),
    cover: covers.get(version.id) ?? null,
  };
  return { ...designFields(row), current };
}

export const toPicture = ({ ownerId: _, ...picture }: RecordPicture): DesignPicture => picture;

/** A design with every version of it and their pictures. */
export function toDesign(
  row: DesignRow,
  notes: BesideVersions["notes"],
  pictures: readonly RecordPicture[],
): DesignDetail {
  const versions = row.versions.map((version) => ({
    ...versionFields(version, notes),
    pictures: pictures.filter(({ ownerId }) => ownerId === version.id).map(toPicture),
    updatedAt: version.updatedAt.toISOString(),
  }));
  return { ...designFields(row), versions };
}

/** Those the family is deciding on first, whoever has waited longest at the top; those put away last. */
export function inOrder(rows: readonly DesignRow[]): DesignRow[] {
  const waitingSince = ({ status, versions }: DesignRow): number => {
    if (status === "archived") return Number.POSITIVE_INFINITY;
    const shared = versions.find((version) => version.status === "shared");
    return shared?.sharedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  };
  // Those that stand equal keep the order they were read in: the last worked on first.
  return [...rows].sort((a, b) => {
    const [first, second] = [waitingSince(a), waitingSince(b)];
    return first === second ? 0 : first - second;
  });
}

/** A design as the audit log keeps it, and as a request would send it. */
export const asSent = (row: DesignRow) => ({
  title: row.title,
  category: row.category,
  functionId: row.functionId,
  brief: row.briefText,
  ownerUserId: row.ownerUserId,
});
