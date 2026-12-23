import { useClientInvitations } from "@ampm/api-client";
import { ScreenHeader } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { INVITATIONS_LINE, invitationsHeadline } from "./family-invitations.format";

/**
 * Over what the family's guests will be sent: how many wait for them, and how many are settled.
 *
 *   <InvitationsTitle projectId={wedding.id} />
 */
export function InvitationsTitle({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const items = useClientInvitations(projectId).data?.items ?? [];
  return (
    <ScreenHeader
      size="display"
      title={invitationsHeadline(items)}
      subtitle={isWide && items.length > 0 ? INVITATIONS_LINE : undefined}
    />
  );
}
