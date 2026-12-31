import { useClientInvitations } from "@ampm/api-client";
import { ScreenHeader } from "@ampm/ui";

import { invitationsLine } from "./family-invitations.format";

/**
 * Over what the family's guests will be sent (AInvites): how many wait for them, and how many are settled.
 *
 *   <InvitationsTitle projectId={wedding.id} />
 */
export function InvitationsTitle({ projectId }: { readonly projectId: string }) {
  const items = useClientInvitations(projectId).data?.items ?? [];
  return <ScreenHeader size="display" title="Invitations" subtitle={invitationsLine(items)} />;
}
