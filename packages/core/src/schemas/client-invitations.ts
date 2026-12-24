import { z } from "zod";

import { clientApproval } from "./approvals";
import { isoDateTime, uuid } from "./common";
import { invitationChannel, invitationType, invitationWords } from "./invitations";
import { shownPicture } from "./record-pictures";
import { shownStanding, shownVersionFields } from "./shown-versions";

/*
 * What a wedding's guests will be sent, as its family reads it (CP-30, D-338): the versions it was shown, and what it
 * said of each. Never that a next version is being made. A version AMPM took back, and an invitation it put away, are
 * not there.
 */

/** The version an invitation stands at, as a card shows it. */
export const clientInvitationCurrent = z
  .object({
    ...shownVersionFields,
    /** The last day AMPM asked them to answer by. */
    answerBy: z.iso.date(),
    /** Its first picture, in small and larger; null when it has none, or it can't be shown. */
    cover: shownPicture.nullable(),
  })
  .strict();
export type ClientInvitationCurrent = z.infer<typeof clientInvitationCurrent>;

/** One version with its words and its pictures. */
export const clientInvitationVersion = z
  .object({ ...shownVersionFields, words: invitationWords, pictures: z.array(shownPicture) })
  .strict();
export type ClientInvitationVersion = z.infer<typeof clientInvitationVersion>;

const invitationFields = {
  id: uuid,
  title: z.string(),
  type: invitationType,
  /** How it is meant to reach their guests. */
  channels: z.array(invitationChannel),
  standing: shownStanding,
  /** When they were last shown something of it, or answered. */
  changedAt: isoDateTime,
};

/** One invitation as a card. */
export const clientInvitationItem = z
  .object({ ...invitationFields, current: clientInvitationCurrent })
  .strict();
export type ClientInvitationItem = z.infer<typeof clientInvitationItem>;

/** Every invitation they were shown: those that wait for them first, the soonest at the top. */
export const clientInvitationList = z.object({ items: z.array(clientInvitationItem) }).strict();
export type ClientInvitationList = z.infer<typeof clientInvitationList>;

/** One invitation with every version they were shown, the newest first. */
export const clientInvitationDetail = z
  .object({
    ...invitationFields,
    versions: z.array(clientInvitationVersion).min(1),
    /** What they are asked about the version it stands at, and what was said. */
    approval: clientApproval.nullable(),
  })
  .strict();
export type ClientInvitationDetail = z.infer<typeof clientInvitationDetail>;
