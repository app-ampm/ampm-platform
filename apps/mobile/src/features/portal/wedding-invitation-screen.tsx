import type { ReactNode } from "react";

import { FamilyInvitationScreen } from "@/features/family-invitations/family-invitation-screen";

import { WeddingGate } from "./wedding-gate";

export interface WeddingInvitationScreenProps {
  readonly invitationId: string;
  /** The wedding it is for, as the address names it; without it, whichever of theirs has it. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * One invitation of the client's own wedding, `/portal/wedding/invitations/[invitationId]` (CP-30, D-338), behind the
 * same gate as the Wedding tab.
 *
 *   <WeddingInvitationScreen invitationId={invitationId} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingInvitationScreen(props: WeddingInvitationScreenProps) {
  const { invitationId, weddingId, tabBar } = props;
  return (
    <WeddingGate tabBar={tabBar}>
      {(weddings) => (
        <FamilyInvitationScreen
          projectIds={weddingId ? [weddingId] : weddings.map(({ id }) => id)}
          invitationId={invitationId}
          tabBar={tabBar}
        />
      )}
    </WeddingGate>
  );
}
