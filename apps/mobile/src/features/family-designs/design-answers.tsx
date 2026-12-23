import type { ClientApproval, ClientDesignVersion } from "@ampm/core";

import { alsoSeenBy } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useVersionAnswer } from "@/features/shown-versions/use-version-answer";

export interface DesignAnswersProps {
  readonly version: ClientDesignVersion;
  /** What they are asked about it. */
  readonly approval: ClientApproval;
}

/**
 * The family's answer to the version that waits for them (App-Approve, App-Changes, AC-09.1): yes, which locks it; what
 * should change; or no.
 *
 *   <DesignAnswers version={version} approval={design.approval} />
 */
export function DesignAnswers({ version, approval }: DesignAnswersProps) {
  const readerId = useReaderId();
  const { pending, send } = useVersionAnswer(approval);
  const { id, versionNumber } = version;
  return (
    <ApprovePanel
      recordId={id}
      approval={approval}
      readerId={readerId}
      yes={{
        label: `Approve version ${versionNumber}`,
        onPress: () => send("approved"),
        loading: pending === "approved",
      }}
      changes={{
        description:
          `We draw version ${versionNumber + 1} from what you write. Nothing is made until you say yes. ${alsoSeenBy(approval, readerId)}`.trim(),
        placeholder: "e.g. The gold on the poles is a bit much. Could the lanterns be warmer?",
        isSending: pending === "revision_requested",
        onSend: (comment, onDone) => send("revision_requested", comment, onDone),
      }}
      no={{
        title: "Say no to this design?",
        whyPlaceholder: "e.g. It isn’t what we had in mind for the evening",
        isSending: pending === "rejected",
        onSend: (onDone, why) => send("rejected", why, onDone),
      }}
      testID="design"
    />
  );
}
