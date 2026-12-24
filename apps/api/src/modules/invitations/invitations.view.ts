import type { InvitationDetail, InvitationListItem } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import type { RecordCover, RecordPicture } from "../media/record-pictures.service.js";
import { picturesIn, toTeamVersion } from "../shown-versions/team-version.view.js";
import { toWords } from "./invitation-words.js";
import type { InvitationRow } from "./invitations.repository.js";

/*
 * A wedding's invitations as the team reads them (TW-41, D-338). Nothing here is sent to a client: the family's own
 * model is in `client-invitations.view.ts`.
 */

/** The version of its design the family agreed to; null while there is none, or when the design was put away. */
export const agreedDesignVersion = ({ design }: Pick<InvitationRow, "design">): string | null =>
  design && design.status !== "archived" ? (design.versions[0]?.id ?? null) : null;

const invitationFields = (row: InvitationRow) => ({
  id: row.id,
  title: row.title,
  type: row.invitationType,
  channels: row.channels,
  design: row.design && {
    id: row.design.id,
    title: row.design.title,
    isAgreed: agreedDesignVersion(row) !== null,
  },
  status: row.status,
  isShownToFamily: row.clientVisible,
  updatedAt: row.updatedAt.toISOString(),
});

export function toInvitationItem(
  row: InvitationRow,
  covers: ReadonlyMap<string, RecordCover>,
): InvitationListItem {
  const version = currentVersionOf(row.versions);
  const current = version && { ...toTeamVersion(version), cover: covers.get(version.id) ?? null };
  return { ...invitationFields(row), current };
}

/** An invitation with every version of it, their words and their pictures. */
export function toInvitation(
  row: InvitationRow,
  pictures: readonly RecordPicture[],
): InvitationDetail {
  const versions = row.versions.map((version) => ({
    ...toTeamVersion(version),
    words: toWords(version),
    pictures: picturesIn(pictures, version.id),
    updatedAt: version.updatedAt.toISOString(),
  }));
  return { ...invitationFields(row), versions };
}

/** An invitation as the audit log keeps it, and as a request would send it. */
export const asSent = (row: InvitationRow) => ({
  title: row.title,
  type: row.invitationType,
  channels: row.channels,
  designId: row.designItemId,
});
