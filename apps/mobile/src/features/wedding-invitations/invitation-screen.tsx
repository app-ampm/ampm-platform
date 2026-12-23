import type { ReactNode } from "react";

import { useInvitation, useMe } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingInvitationsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { InvitationPage } from "./invitation-page";
import { useInvitationPermissions } from "./use-invitation-permissions";

const SIGN_IN = "Sign in to view this invitation";
const NOT_FOUND = {
  title: "We couldn’t find this invitation",
  description: "It may have been deleted, or it isn’t yours to look at.",
};

interface InvitationBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly invitationId: string;
}

function InvitationBody({ wedding, invitationId }: InvitationBodyProps) {
  const { canOpen } = useInvitationPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const invitation = useInvitation({ projectId: wedding.id, invitationId }, { enabled: canOpen });
  const goToSignIn = useGoToSignIn();
  if (invitation.data) return <InvitationPage wedding={wedding} invitation={invitation.data} />;
  if (invitation.isError) {
    return (
      <QueryErrorState
        error={invitation.error}
        onRetry={() => void invitation.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
        notFound={NOT_FOUND}
      />
    );
  }
  if (!isKnown || canOpen) return <PartLoading testID="invitation-loading" />;
  return <EmptyState {...NOT_FOUND} testID="invitation-none" />;
}

export interface InvitationScreenProps {
  readonly projectId: string;
  readonly invitationId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One invitation of a wedding (TW-41, D-338): its versions with their words for each side and their pictures, where each
 * stands with the family and what they said, and what can be done next: work on a draft, share it, take it back, or put
 * the invitation away. One that is not this person's, or that does not exist, reads the same.
 *
 *   <InvitationScreen projectId={projectId} invitationId={invitationId} tabBar={<AppTabBar />} />
 */
export function InvitationScreen({ projectId, invitationId, tabBar }: InvitationScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="invitations"
      title="Invitation"
      home={weddingInvitationsHref(projectId)}
      backLabel="Back to the invitations"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="invitation-page"
    >
      {(wedding) => <InvitationBody wedding={wedding} invitationId={invitationId} />}
    </WeddingPartScreen>
  );
}
