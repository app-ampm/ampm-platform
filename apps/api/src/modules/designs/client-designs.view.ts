import type {
  ClientApproval,
  ClientDesignDetail,
  ClientDesignItem,
  ClientDesignVersion,
} from "@ampm/core";
import { lastSeenVersionOf } from "@ampm/policy";

import type { ShownRecordPicture } from "../media/record-pictures.service.js";
import { SAMPLE_DECIDER, SAMPLE_DESIGNER } from "../projects/sample-team.js";
import {
  shownPicturesIn,
  toShownCurrent,
  toShownVersions,
  type ShownVersions,
} from "../shown-versions/shown-version.view.js";
import type { DesignRow } from "./designs.repository.js";
import { functionOf } from "./designs.view.js";

/*
 * A wedding's designs as its family reads them (CP-28, CP-29, D-337). Only what they were shown goes in: whether AMPM
 * is making a next version is not said, here or by where the design stands.
 */

/** A design as far as they were shown it. */
export interface ShownDesign extends ShownVersions {
  readonly design: DesignRow;
}

/** What they were shown of a design; null when they were shown none of it. */
export function toShown(design: DesignRow): ShownDesign | null {
  const shown = toShownVersions(design.versions);
  return shown && { design, ...shown };
}

const designFields = ({ design, standing, changedAt }: ShownDesign) => ({
  id: design.id,
  title: design.title,
  category: design.category,
  function: functionOf(design),
  standing,
  changedAt,
});

/** One design as a card; null while the question about it can't be read. */
export function toClientDesignItem(
  shown: ShownDesign,
  covers: readonly ShownRecordPicture[],
): ClientDesignItem | null {
  const current = toShownCurrent(shown.current, covers);
  return current && { ...designFields(shown), current };
}

/** What stands beside a design, and is read for one reader. */
interface BesideShown {
  readonly pictures: readonly ShownRecordPicture[];
  readonly approval: ClientApproval | null;
  /** Whether the reader may write on the version that is still talked about. */
  readonly mayComment: boolean;
}

/** One design with every version they were shown. */
export function toClientDesign(
  shown: ShownDesign,
  { pictures, approval, mayComment }: BesideShown,
): ClientDesignDetail {
  const talked = lastSeenVersionOf(shown.versions.map(({ row }) => row));
  return {
    ...designFields(shown),
    versions: shown.versions.map(({ row, fields }) => ({
      ...fields,
      pictures: shownPicturesIn(pictures, row.id),
      canComment: mayComment && row === talked,
    })),
    approval,
  };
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
