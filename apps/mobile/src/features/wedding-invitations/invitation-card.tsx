import type { InvitationListItem } from "@ampm/core";

import { aboutLine } from "@/features/invitations/invitation-look";
import { InvitationTile } from "@/features/invitations/invitation-tile";
import { weddingInvitationHref } from "@/features/weddings/weddings.format";

import { invitationChip, invitationLine, invitationSpoken } from "./invitations.format";

export interface InvitationCardProps {
  readonly projectId: string;
  readonly invitation: InvitationListItem;
}

/**
 * One invitation in the team's list (Admin-Invitations): its cards, what it is, and where its version is with the
 * family.
 *
 *   <InvitationCard projectId={wedding.id} invitation={invitation} />
 */
export function InvitationCard({ projectId, invitation }: InvitationCardProps) {
  const now = new Date();
  return (
    <InvitationTile
      title={invitation.title}
      picture={invitation.current?.cover?.webUrl}
      about={aboutLine(invitation)}
      chip={invitationChip(invitation, now)}
      line={invitationLine(invitation, now)}
      href={weddingInvitationHref(projectId, invitation.id)}
      spoken={invitationSpoken(invitation, now)}
      testID={`invitation-${invitation.id}`}
    />
  );
}
