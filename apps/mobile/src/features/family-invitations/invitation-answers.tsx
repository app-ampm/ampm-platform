import type { ClientApproval, ClientInvitationVersion, InvitationType } from "@ampm/core";

import { alsoSeenBy } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useVersionAnswer } from "@/features/shown-versions/use-version-answer";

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
  const readerId = useReaderId();
  const { pending, send } = useVersionAnswer(approval);
  const { id, versionNumber } = version;
  return (
    <ApprovePanel
      recordId={id}
      approval={approval}
      readerId={readerId}
      yes={{
        label: approveLabel(type, versionNumber),
        onPress: () => send("approved"),
        loading: pending === "approved",
      }}
      changes={{
        description:
          `We write version ${versionNumber + 1} from what you say. Nothing goes to your guests until you say yes. ${alsoSeenBy(approval, readerId)}`.trim(),
        placeholder: "e.g. My grandmother’s name is spelt Lakshmi, and the sangeet starts at seven",
        isSending: pending === "revision_requested",
        onSend: (comment, onDone) => send("revision_requested", comment, onDone),
      }}
      no={{
        title: "Say no to this invitation?",
        whyPlaceholder: "e.g. We’d like something simpler, without the foil",
        isSending: pending === "rejected",
        onSend: (onDone, why) => send("rejected", why, onDone),
      }}
      testID="invitation"
    />
  );
}
