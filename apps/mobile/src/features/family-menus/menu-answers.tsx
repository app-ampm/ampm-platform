import type { ClientMenuDetail, ClientMenuVersion } from "@ampm/core";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { SettledCard } from "@/features/shown-versions/settled-card";
import { isNewest } from "@/features/shown-versions/shown-version.format";
import { TheirAnswer } from "@/features/shown-versions/their-answer";
import { VersionAnswers } from "@/features/shown-versions/version-answers";

export interface MenuAnswersProps {
  readonly projectId: string;
  readonly menu: ClientMenuDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientMenuVersion;
}

/**
 * The family's answer to the version that waits for them (App-Menu, Portal-Menu, AC-09.1): yes to every dish of it, what
 * should change, or no; and what they said, once they have.
 *
 *   <MenuAnswers projectId={wedding.id} menu={menu} version={version} />
 */
export function MenuAnswers({ projectId, menu, version }: MenuAnswersProps) {
  const stop = useWeddingStops()(projectId);
  const { approval, standing } = menu;
  const isNow = isNewest(menu, version);
  if (isNow && standing === "approved")
    return <SettledCard approval={approval} version={version} />;
  if (!isNow || standing !== "waiting") return <TheirAnswer version={version} />;
  if (stop || !approval) return null;
  return (
    <VersionAnswers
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
