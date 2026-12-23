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
 * A wedding's designs as the team reads them (TW-40, D-336). Nothing here is sent to a client: the family's own model
 * is in `client-designs.view.ts`.
 */

/** What stands beside designs and is kept elsewhere. */
interface Beside {
  /** How many notes the team left on each version; one with none is not there. */
  readonly notes: ReadonlyMap<string, number>;
  /** How many of the family's comments wait for AMPM, by the design; one with none may not be there. */
  readonly unanswered: ReadonlyMap<string, number>;
}

/** What the one who settled it said; an answer is written once, by one person each. */
export function answerTo({
  decidedAt,
  decider,
  approval,
}: DesignVersionRow): DesignVersion["answer"] {
  if (!decidedAt || !decider) return null;
  const said = approval?.decisions.find(({ approverUserId }) => approverUserId === decider.id);
  return { at: decidedAt.toISOString(), by: decider, comment: said?.comment ?? null };
}

const versionFields = (row: DesignVersionRow, notes: Beside["notes"]) => ({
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

export const functionOf = ({ weddingFunction: fn }: Pick<DesignRow, "weddingFunction">) =>
  fn && { id: fn.id, name: fn.name, typeKey: fn.functionType.typeKey };

const designFields = (row: DesignRow, unanswered: Beside["unanswered"]) => ({
  id: row.id,
  title: row.title,
  category: row.category,
  function: functionOf(row),
  status: row.status,
  owner: row.owner,
  brief: row.briefText,
  isShownToFamily: row.clientVisible,
  unansweredCount: unanswered.get(row.id) ?? 0,
  updatedAt: row.updatedAt.toISOString(),
});

export function toDesignItem(
  row: DesignRow,
  { notes, unanswered, covers }: Beside & { readonly covers: ReadonlyMap<string, RecordCover> },
): DesignListItem {
  const version = designCurrent(row.versions);
  const current: DesignCurrentVersion | null = version && {
    ...versionFields(version, notes),
    cover: covers.get(version.id) ?? null,
  };
  return { ...designFields(row, unanswered), current };
}

export const toPicture = ({ ownerId: _, ...picture }: RecordPicture): DesignPicture => picture;

/** A design with every version of it and their pictures. */
export function toDesign(
  row: DesignRow,
  { notes, unanswered, pictures }: Beside & { readonly pictures: readonly RecordPicture[] },
): DesignDetail {
  const versions = row.versions.map((version) => ({
    ...versionFields(version, notes),
    pictures: pictures.filter(({ ownerId }) => ownerId === version.id).map(toPicture),
    updatedAt: version.updatedAt.toISOString(),
  }));
  return { ...designFields(row, unanswered), versions };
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
