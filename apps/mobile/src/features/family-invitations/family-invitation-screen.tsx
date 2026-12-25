import type { ReactNode } from "react";

import { useClientInvitation, useWeddingOfInvitation } from "@ampm/api-client";

import { FamilyRecordScreen } from "@/features/own-weddings/family-record-screen";
import { familyInvitationsHref } from "@/features/own-weddings/own-wedding.format";

import { FamilyInvitation } from "./family-invitation";
import { InvitationsLoading } from "./family-invitations";
import { INVITATION_NOT_HERE } from "./family-invitations.format";

export interface FamilyInvitationScreenProps {
  /** The wedding the address names, or every one of theirs: a message about an invitation names it alone. */
  readonly projectIds: readonly string[];
  readonly invitationId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One invitation of the family's, at `/portal/wedding/invitations/[invitationId]` (CP-30, AC-09.7, D-338): its versions,
 * the words each side's guests will read, and the way to say yes, ask for changes or say no. Never that a next version
 * is being written.
 *
 *   <FamilyInvitationScreen projectIds={[wedding.id]} invitationId={invitationId} tabBar={<AppTabBar />} />
 */
export function FamilyInvitationScreen({
  projectIds,
  invitationId,
  tabBar,
}: FamilyInvitationScreenProps) {
  const wedding = useWeddingOfInvitation(invitationId, projectIds);
  const read = useClientInvitation({ projectId: wedding.projectId ?? "", invitationId });
  return (
    <FamilyRecordScreen
      {...{ wedding, read, projectIds, tabBar }}
      recordId={invitationId}
      homeOf={familyInvitationsHref}
      all="your invitations"
      notHere={INVITATION_NOT_HERE}
      loading={<InvitationsLoading />}
      testID="invitation"
    >
      {({ projectId, record, onBack }) => (
        <FamilyInvitation {...{ projectId, onBack, tabBar }} invitation={record} />
      )}
    </FamilyRecordScreen>
  );
}
