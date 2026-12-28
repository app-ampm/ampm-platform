import { Columns } from "@ampm/ui";

import { FamilyFeedbackPanel } from "./family-feedback-panel";
import { FamilyPhotosPanel } from "./family-photos-panel";
import type { FamilySidePermissions } from "./use-closing-permissions";

export interface FamilySideProps {
  readonly projectId: string;
  readonly may: FamilySidePermissions;
}

/** What the family has on its home once the wedding is over, and what it told AMPM there (D-428). */
export function FamilySide({ projectId, may }: FamilySideProps) {
  if (!may.canReadPhotos && !may.canReadFeedback) return null;
  return (
    <Columns ratios={[1.2, 1]} align="start" testID="closing-family">
      {may.canReadPhotos ? (
        <FamilyPhotosPanel
          projectId={projectId}
          canSet={may.canSetPhotos}
          canDrop={may.canDropPhotos}
        />
      ) : null}
      {may.canReadFeedback ? <FamilyFeedbackPanel projectId={projectId} /> : null}
    </Columns>
  );
}
