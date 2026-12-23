import type { ClientApproval, ClientInvitationDetail, ClientInvitationItem } from "@ampm/core";

import type { ShownRecordPicture } from "../media/record-pictures.service.js";
import {
  shownPicturesIn,
  toShownCurrent,
  toShownVersions,
  type ShownVersions,
} from "../shown-versions/shown-version.view.js";
import { toWords } from "./invitation-words.js";
import type { InvitationRow, InvitationVersionRow } from "./invitations.repository.js";

/*
 * A wedding's invitations as its family reads them (CP-30, D-338). Only what they were shown goes in: neither a next
 * version nor the design it is drawn as is named here.
 */

/** An invitation as far as they were shown it. */
export interface ShownInvitation extends ShownVersions<InvitationVersionRow> {
  readonly invitation: InvitationRow;
}

/** What they were shown of an invitation; null when they were shown none of it. */
export function toShown(invitation: InvitationRow): ShownInvitation | null {
  const shown = toShownVersions(invitation.versions);
  return shown && { invitation, ...shown };
}

const invitationFields = ({ invitation, standing, changedAt }: ShownInvitation) => ({
  id: invitation.id,
  title: invitation.title,
  type: invitation.invitationType,
  channels: invitation.channels,
  standing,
  changedAt,
});

/** One invitation as a card; null while the question about it can't be read. */
export function toClientInvitationItem(
  shown: ShownInvitation,
  covers: readonly ShownRecordPicture[],
): ClientInvitationItem | null {
  const current = toShownCurrent(shown.current, covers);
  return current && { ...invitationFields(shown), current };
}

/** One invitation with every version they were shown. */
export function toClientInvitation(
  shown: ShownInvitation,
  pictures: readonly ShownRecordPicture[],
  approval: ClientApproval | null,
): ClientInvitationDetail {
  return {
    ...invitationFields(shown),
    versions: shown.versions.map(({ row, fields }) => ({
      ...fields,
      words: toWords(row),
      pictures: shownPicturesIn(pictures, row.id),
    })),
    approval,
  };
}
