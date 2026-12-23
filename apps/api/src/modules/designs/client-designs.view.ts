import type {
  ClientApproval,
  ClientDesignDetail,
  ClientDesignItem,
  ClientDesignPicture,
  ClientDesignStanding,
  ClientDesignVersion,
} from "@ampm/core";
import {
  designCurrent,
  designStanding,
  designTalkedAbout,
  type DesignStanding,
} from "@ampm/policy";

import { isoDay } from "../../db/stored-times.js";
import type { ShownPicture } from "../media/record-pictures.service.js";
import { SAMPLE_DECIDER, SAMPLE_DESIGNER } from "../projects/sample-team.js";
import type { DesignRow, DesignVersionRow } from "./designs.repository.js";
import { answerTo, functionOf } from "./designs.view.js";

/*
 * A wedding's designs as its family reads them (CP-28, CP-29, D-337). Only what they were shown goes in: whether AMPM
 * is making a next version is not said, here or by where the design stands.
 */

const STANDS: Readonly<Record<DesignStanding, ClientDesignStanding>> = {
  review: "waiting",
  approved: "approved",
  in_progress: "in_progress",
  briefing: "in_progress",
};

/** One version they were shown, with the row it was read from. */
interface Seen {
  readonly row: DesignVersionRow;
  readonly fields: Pick<
    ClientDesignVersion,
    "id" | "versionNumber" | "status" | "summary" | "shared" | "answer"
  >;
}

/** The version as they read it; null for a draft and for one AMPM took back. */
function toSeen(row: DesignVersionRow): Seen | null {
  const { id, versionNumber, status, summary, sharedAt, sender } = row;
  if (status === "draft" || status === "withdrawn" || !sharedAt || !sender) return null;
  const shared = { at: sharedAt.toISOString(), by: sender };
  return { row, fields: { id, versionNumber, status, summary, shared, answer: answerTo(row) } };
}

const seenOf = ({ versions }: DesignRow): Seen[] =>
  versions.map(toSeen).filter((seen) => seen !== null);

/** The versions they were shown of a design: the newest first, and the one it stands at. */
export interface ShownDesign {
  readonly design: DesignRow;
  readonly versions: readonly Seen[];
  readonly current: Seen;
}

/** A design as far as they were shown it; null when they were shown none of it. */
export function toShown(design: DesignRow): ShownDesign | null {
  const versions = seenOf(design);
  const at = designCurrent(versions.map(({ row }) => row));
  const current = versions.find(({ row }) => row === at);
  return current ? { design, versions, current } : null;
}

const designFields = ({ design, versions }: ShownDesign) => {
  const moments = versions.flatMap(({ row }) => [row.sharedAt, row.decidedAt]);
  const last = Math.max(...moments.map((moment) => moment?.getTime() ?? 0));
  return {
    id: design.id,
    title: design.title,
    category: design.category,
    function: functionOf(design),
    standing: STANDS[designStanding(versions.map(({ row }) => row))],
    changedAt: new Date(last).toISOString(),
  };
};

const toPicture = ({ ownerId: _, ...picture }: ShownPicture): ClientDesignPicture => picture;

/** One design as a card; null while the question about it can't be read. */
export function toClientDesignItem(
  shown: ShownDesign,
  covers: readonly ShownPicture[],
): ClientDesignItem | null {
  const { row, fields } = shown.current;
  if (!row.approval) return null;
  const cover = covers.find(({ ownerId }) => ownerId === row.id);
  const answerBy = isoDay(row.approval.answerBy);
  return {
    ...designFields(shown),
    current: { ...fields, answerBy, cover: cover ? toPicture(cover) : null },
  };
}

/** What stands beside a design, and is read for one reader. */
interface BesideShown {
  readonly pictures: readonly ShownPicture[];
  readonly approval: ClientApproval | null;
  /** Whether the reader may write on the version that is still talked about. */
  readonly mayComment: boolean;
}

/** One design with every version they were shown. */
export function toClientDesign(
  shown: ShownDesign,
  { pictures, approval, mayComment }: BesideShown,
): ClientDesignDetail {
  const talked = designTalkedAbout(shown.versions.map(({ row }) => row));
  return {
    ...designFields(shown),
    versions: shown.versions.map(({ row, fields }) => ({
      ...fields,
      pictures: pictures.filter(({ ownerId }) => ownerId === row.id).map(toPicture),
      canComment: mayComment && row === talked,
    })),
    approval,
  };
}

/** Those that wait for them first, the soonest at the top; then what changed last. */
export function forTheFamily(items: readonly ClientDesignItem[]): ClientDesignItem[] {
  const isWaiting = ({ standing }: ClientDesignItem): boolean => standing === "waiting";
  const waiting = items.filter(isWaiting);
  const others = items.filter((item) => !isWaiting(item));
  return [
    ...waiting.sort((a, b) => a.current.answerBy.localeCompare(b.current.answerBy)),
    ...others.sort((a, b) => b.changedAt.localeCompare(a.changedAt)),
  ];
}

type Said = Pick<ClientDesignVersion, "shared" | "answer">;

/** The sample wedding is written by the demo's own login; its reader is told of the invented people instead. */
export function inTheSample<V extends Said>(version: V): V {
  const { shared, answer } = version;
  const { id, name } = SAMPLE_DESIGNER;
  return {
    ...version,
    shared: { ...shared, by: { id, name } },
    answer: answer && { ...answer, by: SAMPLE_DECIDER },
  };
}
