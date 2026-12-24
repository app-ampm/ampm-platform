import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useClientInvitation, useWeddingOfInvitation } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader } from "@ampm/ui";

import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";
import { familyInvitationsHref } from "@/features/own-weddings/own-wedding.format";
import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { FamilyInvitation } from "./family-invitation";
import { InvitationsLoading } from "./family-invitations";
import { INVITATION_NOT_HERE } from "./family-invitations.format";

export interface FamilyInvitationScreenProps {
  /** The wedding the address names, or every one of theirs: a message about an invitation names it alone. */
  readonly projectIds: readonly string[];
  readonly invitationId: string;
  readonly tabBar?: ReactNode;
}

/** The invitation, whichever of their weddings it is for. */
function useInvitationOf(invitationId: string, projectIds: readonly string[]) {
  const wedding = useWeddingOfInvitation(invitationId, projectIds);
  const projectId = wedding.projectId ?? "";
  const invitation = useClientInvitation({ projectId, invitationId });
  const isGone = isAppError(invitation.error) && invitation.error.code === "not_found";
  return {
    projectId,
    invitation: invitation.data,
    isMissing: wedding.projectId === null || isGone,
    error: wedding.error ?? invitation.error,
    refetch: wedding.error ? wedding.refetch : () => void invitation.refetch(),
  };
}

/** One that isn't theirs or isn't there any more, with the way to the others. */
function NotHere({ onSeeAll }: { readonly onSeeAll: () => void }) {
  return (
    <EmptyState
      {...INVITATION_NOT_HERE}
      action={{ label: "See your invitations", onPress: onSeeAll }}
      testID="invitation-not-here"
    />
  );
}

/**
 * One invitation of the family's, at `/portal/wedding/invitations/[invitationId]` (CP-30, AC-09.7, D-338): its versions,
 * the words each side's guests will read, and the way to say yes, ask for changes or say no. Never that a next version
 * is being written.
 *
 *   <FamilyInvitationScreen projectIds={[wedding.id]} invitationId={invitationId} tabBar={<AppTabBar />} />
 */
export function FamilyInvitationScreen(props: FamilyInvitationScreenProps) {
  const { projectIds, invitationId, tabBar } = props;
  const router = useRouter();
  const { projectId, invitation, isMissing, error, refetch } = useInvitationOf(
    invitationId,
    projectIds,
  );
  const home = familyInvitationsHref(projectId || (projectIds[0] ?? ""));
  const onBack = useBackTo(home);
  if (invitation && !isMissing)
    return (
      <KeepState key={invitationId}>
        <FamilyInvitation {...{ projectId, invitation, onBack, tabBar }} />
      </KeepState>
    );
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Your invitations"
          onBack={onBack}
          backLabel="Back to your invitations"
        />
      }
      testID="family-invitation-screen"
    >
      {isMissing ? (
        <NotHere onSeeAll={() => router.replace(home)} />
      ) : error ? (
        <OwnWeddingError error={error} onRetry={refetch} />
      ) : (
        <InvitationsLoading />
      )}
    </Screen>
  );
}
