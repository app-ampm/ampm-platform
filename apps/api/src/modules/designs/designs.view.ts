import type { DesignCurrentVersion, DesignDetail, DesignListItem } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import type { RecordCover, RecordPicture } from "../media/record-pictures.service.js";
import { picturesIn, toTeamVersion } from "../shown-versions/team-version.view.js";
import type { DesignRow } from "./designs.repository.js";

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
  const version = currentVersionOf(row.versions);
  const current: DesignCurrentVersion | null = version && {
    ...toTeamVersion(version),
    noteCount: notes.get(version.id) ?? 0,
    cover: covers.get(version.id) ?? null,
  };
  return { ...designFields(row, unanswered), current };
}

/** A design with every version of it and their pictures. */
export function toDesign(
  row: DesignRow,
  { notes, unanswered, pictures }: Beside & { readonly pictures: readonly RecordPicture[] },
): DesignDetail {
  const versions = row.versions.map((version) => ({
    ...toTeamVersion(version),
    noteCount: notes.get(version.id) ?? 0,
    pictures: picturesIn(pictures, version.id),
    updatedAt: version.updatedAt.toISOString(),
  }));
  return { ...designFields(row, unanswered), versions };
}

/** A design as the audit log keeps it, and as a request would send it. */
export const asSent = (row: DesignRow) => ({
  title: row.title,
  category: row.category,
  functionId: row.functionId,
  brief: row.briefText,
  ownerUserId: row.ownerUserId,
});
