import type { FamilyAfterwards } from "@ampm/core";

import { FeedbackForm } from "./feedback-form";
import { ToldFeedback } from "./told-feedback";

export interface FeedbackPartProps {
  readonly projectId: string;
  readonly after: FamilyAfterwards;
}

/** How it was: asked until they have told it, and read back from then on. */
export function FeedbackPart({ projectId, after }: FeedbackPartProps) {
  if (after.feedback) return <ToldFeedback feedback={after.feedback} />;
  return after.isAsked ? <FeedbackForm projectId={projectId} /> : null;
}
