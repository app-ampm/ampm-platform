import { useShareDesignVersion } from "@ampm/api-client";
import type { DesignDetail, DesignVersion } from "@ampm/core";

import { ShareVersionSheet } from "@/features/shown-versions/share-version-sheet";

import { shareBlocker } from "./share-blocker";

export interface ShareDesignSheetProps {
  readonly projectId: string;
  readonly design: DesignDetail;
  /** The draft that is shared. */
  readonly draft: DesignVersion;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** What the family sees and is asked. */
function asksFor({ pictures: { length } }: DesignVersion): string {
  const what = length === 1 ? "the picture" : `the ${length} pictures`;
  return `They see ${what} and the words beside ${length === 1 ? "it" : "them"}, and say yes, ask for changes or say no.`;
}

/**
 * Show a design's draft to the family and ask for their answer (TW-40, AC-09.1).
 *
 *   <ShareDesignSheet {...{ projectId, design, draft }} isOpen={isSharing} onClose={close} />
 */
export function ShareDesignSheet({ projectId, design, draft, ...sheet }: ShareDesignSheetProps) {
  const share = useShareDesignVersion({ projectId, designId: design.id, versionId: draft.id });
  return (
    <ShareVersionSheet
      record={design}
      draft={draft}
      asks={asksFor(draft)}
      blocker={shareBlocker(draft)}
      share={share}
      {...sheet}
    />
  );
}
