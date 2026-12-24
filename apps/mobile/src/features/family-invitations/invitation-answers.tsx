import type { ClientApproval, ClientInvitationVersion, InvitationType } from "@ampm/core";

import { VersionAnswers } from "@/features/shown-versions/version-answers";

import { approveLabel } from "./family-invitations.format";

export interface InvitationAnswersProps {
  readonly type: InvitationType;
  readonly version: ClientInvitationVersion;
  /** What they are asked about it. */
  readonly approval: ClientApproval;
}

/**
 * The family's answer to the version that waits for them (App-Invite, Portal-Invites, AC-09.7): yes to its pictures and
 * every word of it, for both sides at once; what should change; or no.
 *
 *   <InvitationAnswers type={invitation.type} version={version} approval={invitation.approval} />
 */
export function InvitationAnswers({ type, version, approval }: InvitationAnswersProps) {
  const { versionNumber } = version;
  return (
    <VersionAnswers
      version={version}
      approval={approval}
      yes={{
        label: approveLabel(type, versionNumber),
        settles:
          "That settles the pictures and every word of it, and nothing goes to your guests yet.",
      }}
      changes={{
        next: `We write version ${versionNumber + 1} from what you say. Nothing goes to your guests until you say yes.`,
        placeholder: "e.g. My grandmother’s name is spelt Lakshmi, and the sangeet starts at seven",
      }}
      no={{
        title: "Say no to this invitation?",
        whyPlaceholder: "e.g. We’d like something simpler, without the foil",
      }}
      testID="invitation"
    />
  );
}
