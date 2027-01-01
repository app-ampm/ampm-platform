import type { ReactNode } from "react";

import type { ClientInvitationDetail } from "@ampm/core";

import { useFootForAnswers } from "@/features/approvals/use-foot-for-answers";
import { aboutLine } from "@/features/invitations/invitation-look";
import { ShownPage } from "@/features/shown-versions/shown-page";
import { useAsked } from "@/features/shown-versions/use-asked";

import { InvitationAnswers } from "./invitation-answers";
import { InvitationShown, type InvitationShownProps } from "./invitation-shown";
import { InvitationStanding } from "./invitation-standing";
import { useChosenVersion } from "./use-shown-invitation";

export interface FamilyInvitationProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

type VersionProps = FamilyInvitationProps & InvitationShownProps;

/** One version on the page: on a phone the answer stands along the foot, under every word. */
function InvitationPage(props: VersionProps) {
  const { projectId, invitation, version, onChoose, onBack, tabBar } = props;
  const hasFoot = useFootForAnswers();
  const asked = useAsked(projectId, invitation, version);
  const isAskedAtFoot = hasFoot && asked?.isYours === true;
  return (
    <ShownPage
      {...{ projectId, onBack, tabBar }}
      section="invitations"
      title={invitation.title}
      subtitle={aboutLine(invitation)}
      backLabel="All invitations"
      main={<InvitationShown {...{ invitation, version, onChoose }} />}
      side={<InvitationStanding {...{ projectId, invitation, version, isAskedAtFoot }} />}
      foot={
        isAskedAtFoot && asked ? (
          <InvitationAnswers
            type={invitation.type}
            version={version}
            approval={asked.approval}
            hasNote={false}
          />
        ) : undefined
      }
      testID="family-invitation"
    />
  );
}

/**
 * One invitation of the family's (CP-30, AInvites, D-338): the newest version they were shown until another is chosen,
 * with its pictures, its words for each side, and their answer.
 *
 *   <FamilyInvitation projectId={wedding.id} invitation={invitation} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyInvitation(props: FamilyInvitationProps) {
  const { version, choose } = useChosenVersion(props.invitation);
  if (!version) return null;
  return <InvitationPage key={version.id} {...props} version={version} onChoose={choose} />;
}
