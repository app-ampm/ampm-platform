import type { ClientApproval, ClientDesignVersion } from "@ampm/core";

import { VersionAnswers, type AnswersLook } from "@/features/shown-versions/version-answers";

export interface DesignAnswersProps extends AnswersLook {
  readonly version: ClientDesignVersion;
  /** What they are asked about it. */
  readonly approval: ClientApproval;
}

/**
 * The family's answer to the version of a design that waits for them (AApprovals, AC-09.1).
 *
 *   <DesignAnswers version={version} approval={design.approval} look="stack" />
 */
export function DesignAnswers({ version, approval, ...look }: DesignAnswersProps) {
  const { versionNumber } = version;
  return (
    <VersionAnswers
      {...look}
      version={version}
      approval={approval}
      yes={{
        label: `Approve version ${versionNumber}`,
        settles: "That settles the design, and it’s made like this.",
      }}
      changes={{
        next: `We draw version ${versionNumber + 1} from what you write. Nothing is made until you say yes.`,
        placeholder: "e.g. The gold on the poles is a bit much. Could the lanterns be warmer?",
      }}
      no={{
        title: "Say no to this design?",
        whyPlaceholder: "e.g. It isn’t what we had in mind for the evening",
      }}
      testID="design"
    />
  );
}
