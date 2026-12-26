import {
  goesUpAt,
  incidentCategory,
  isIncidentOpen,
  type ClientIncident,
  type Incident,
  type IncidentHolder,
  type IncidentLine,
  type IncidentPhoto,
  type IncidentPolicy,
} from "@ampm/core";

import type { RecordPicture } from "../media/record-pictures.service.js";
import type { IncidentRow } from "./incidents.repository.js";

const toLine = (row: IncidentRow["updates"][number]): IncidentLine => ({
  id: row.id,
  kind: row.kind,
  at: row.happenedAt.toISOString(),
  by: row.author?.name ?? null,
  to: row.toName,
  text: row.body,
});

/** Who has it, with the number to call them on. */
export function toIncidentHolder(row: IncidentRow): IncidentHolder | null {
  if (row.holder) {
    return { userId: row.assignedUserId, name: row.holder.name, phone: row.holder.phone };
  }
  return row.assignedName === null
    ? null
    : { userId: null, name: row.assignedName, phone: row.assignedPhone };
}

/** The pictures of a wedding's incidents, with their links, by their id. */
export type PhotoLinks = ReadonlyMap<string, Pick<RecordPicture, "thumbnailUrl" | "webUrl">>;

const toPhotos = ({ photos }: IncidentRow, links: PhotoLinks): IncidentPhoto[] =>
  photos.flatMap(({ id, takenAt, taker }) => {
    const { thumbnailUrl, webUrl } = links.get(id) ?? { thumbnailUrl: null, webUrl: null };
    if (thumbnailUrl === null || webUrl === null) return [];
    return [{ id, by: taker, at: takenAt.toISOString(), thumbnailUrl, webUrl }];
  });

/** One incident for AMPM's own people. */
export const toIncident = (
  row: IncidentRow,
  policy: IncidentPolicy,
  links: PhotoLinks,
): Incident => ({
  id: row.id,
  functionId: row.functionId,
  category: incidentCategory.parse(row.category),
  severity: row.severity,
  title: row.title,
  description: row.description,
  status: row.status,
  reportedBy: { id: row.reportedByUserId, name: row.reporter.name },
  reportedAt: row.reportedAt.toISOString(),
  holder: toIncidentHolder(row),
  nextCheckAt: row.nextCheckAt?.toISOString() ?? null,
  goesUpAt: row.status === "open" ? (goesUpAt(row, policy)?.toISOString() ?? null) : null,
  wentUpAt: row.escalatedAt?.toISOString() ?? null,
  fixedAt: row.resolvedAt?.toISOString() ?? null,
  fixedBy: row.fixer?.name ?? null,
  fix: row.resolutionNotes,
  isShownToFamily: row.clientVisible,
  lines: row.updates.map(toLine),
  photos: toPhotos(row, links),
  version: row.version,
});

/** What the family reads of one: its title, and whether it is fixed (AC-14.4). */
export const toClientIncident = ({
  id,
  title,
  status,
}: Pick<IncidentRow, "id" | "title" | "status">): ClientIncident => ({
  id,
  title,
  status: isIncidentOpen(status) ? "being_fixed" : "fixed",
});
