import type { ClientInvitationItem, ClientInvitationVersion, InvitationType } from "@ampm/core";

import { aboutLine } from "@/features/invitations/invitation-look";
import {
  cardChip,
  cardLine,
  given,
  standingsLine,
} from "@/features/shown-versions/shown-version.format";

/* What a family reads about what its guests will be sent (CP-30, D-338). No fetching. */

/** What an invitation that is not there means, or one of another wedding: the server never says which. */
export const INVITATION_NOT_HERE = {
  title: "This invitation isn’t here",
  description: "We may have taken it back, or the link is an old one.",
} as const;

const INVITATIONS_LINE = "Nothing goes to your guests before you say yes.";

/** That a yes sends nothing (AC-09.7). */
export const NOT_SENT =
  "Nobody has been sent it: your yes settles the pictures and the words, and nothing more.";

/** What a yes to one does, and doesn't yet. */
export const SENDS_NOTHING = "It settles the pictures and every word, and sends nothing yet.";

/** Under the title: "One to decide and one settled. Nothing goes to your guests before you say yes." */
export const invitationsLine = (
  invitations: readonly Pick<ClientInvitationItem, "standing">[],
  isOver = false,
): string => standingsLine(invitations, INVITATIONS_LINE, isOver);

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

/** Who at AMPM sent it, and what they say of it: "From Ishaan. Gold foil on ivory." */
export function fromLine({
  shared,
  summary,
}: Pick<ClientInvitationVersion, "shared" | "summary">): string {
  const from = `From ${given(shared.by.name)}.`;
  return summary ? `${from} ${summary}` : from;
}

/** What the gold button says: the cards, the envelope and the words are one suite and get one answer (App-Invite). */
export const approveLabel = (type: InvitationType, versionNumber: number): string =>
  type === "invitation" ? "Approve the suite" : `Approve version ${versionNumber}`;

/** When it can go out, beside its name: never before their yes, and no day is set yet. */
export function whenWords({
  standing,
  current,
}: Pick<ClientInvitationItem, "standing" | "current">): string {
  if (standing === "approved") return "Not sent yet";
  if (current.status === "rejected") return "You said no";
  return standing === "waiting" ? "After your yes" : "Being changed";
}
