import type { ClientApproval, ClientMenuVersion } from "@ampm/core";

import { VersionAnswers, type AnswersLook } from "@/features/shown-versions/version-answers";

export interface MenuAnswersProps extends AnswersLook {
  readonly version: ClientMenuVersion;
  /** What they are asked about it. */
  readonly approval: ClientApproval;
}

/**
 * The family's answer to the version of a menu that waits for them (AMenu, AC-09.1): yes to every dish of it, what should
 * change, or no.
 *
 *   <MenuAnswers version={version} approval={menu.approval} look="stack" />
 */
export function MenuAnswers({ version, approval, ...look }: MenuAnswersProps) {
  return (
    <VersionAnswers
      {...look}
      version={version}
      approval={approval}
      yes={{ label: "Approve this menu", settles: "That settles every dish on it." }}
      changes={{
        next: `We write version ${version.versionNumber + 1} from what you say, and mark every change in it.`,
        placeholder: "e.g. No onion in the kadhi, please, and one more sweet for the children",
      }}
      no={{
        title: "Say no to this menu?",
        whyPlaceholder: "e.g. We’d like to begin again, with more from Gujarat",
      }}
      testID="menu"
    />
  );
}
