import type { ClientInvitationItem, ClientInvitationVersion, InvitationType } from "@ampm/core";

import { aboutLine } from "@/features/invitations/invitation-look";
import {
  cardChip,
  cardLine,
  given,
  standingsHeadline,
} from "@/features/shown-versions/shown-version.format";
import type { Chip } from "@/features/shown-versions/version.format";

/* What a family reads about what its guests will be sent (CP-30, D-338). No fetching. */

/** What an invitation that is not there means, or one of another wedding: the server never says which. */
export const INVITATION_NOT_HERE = {
  title: "This invitation isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

export const INVITATIONS_LINE = "Nothing goes to your guests before you say yes.";

/** That a yes sends nothing (AC-09.7). */
export const NOT_SENT =
  "Nobody has been sent it: your yes settles the pictures and the words, and nothing more.";

/** What heads the page: "One to decide and one settled". */
export const invitationsHeadline = (
  invitations: readonly Pick<ClientInvitationItem, "standing">[],
): string => standingsHeadline(invitations, "Your invitations");

/** A card as a screen reader says it, once. */
export const invitationSpoken = (
  invitation: ClientInvitationItem,
  readerId: string,
  now: Date,
): string =>
  [
    invitation.title,
    aboutLine(invitation).replace(/\.$/, ""),
    cardChip(invitation, now).label,
    cardLine(invitation, readerId, now),
  ].join(", ");

/** Which version it is, who at AMPM sent it, and what they say of it: "Version 1, from Ishaan. Gold foil on ivory." */
export function fromLine({
  versionNumber,
  shared,
  summary,
}: Pick<ClientInvitationVersion, "versionNumber" | "shared" | "summary">): string {
  const from = `Version ${versionNumber}, from ${given(shared.by.name)}.`;
  return summary ? `${from} ${summary}` : from;
}

/** What the gold button says: the cards, the envelope and the words are one suite and get one answer (App-Invite). */
export const approveLabel = (type: InvitationType, versionNumber: number): string =>
  type === "invitation" ? "Approve the suite" : `Approve version ${versionNumber}`;

/** When it can go out, beside its name (Portal-Invites): never before their yes, and no day is set yet. */
export function whenChip({
  standing,
  current,
}: Pick<ClientInvitationItem, "standing" | "current">): Chip {
  if (standing === "approved") return { label: "Not sent yet", tone: "success" };
  if (current.status === "rejected") return { label: "You said no", tone: "neutral", icon: "x" };
  return standing === "waiting"
    ? { label: "After your yes", tone: "warning", icon: "clock" }
    : { label: "Being changed", tone: "warning", icon: "edit" };
}
