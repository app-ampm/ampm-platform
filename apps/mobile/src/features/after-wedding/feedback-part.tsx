import type { FamilyAfterwards } from "@ampm/core";
import { Card } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { FeedbackForm } from "./feedback-form";
import { ToldFeedback } from "./told-feedback";

export interface FeedbackPartProps {
  readonly projectId: string;
  readonly after: FamilyAfterwards;
}

/** How it was: asked until they have told it, and read back from then on. On a phone it stands on the page's own sheet. */
export function FeedbackPart({ projectId, after }: FeedbackPartProps) {
  const { isWide } = useWindowClass();
  const part = after.feedback ? (
    <ToldFeedback feedback={after.feedback} />
  ) : after.isAsked ? (
    <FeedbackForm projectId={projectId} />
  ) : null;
  if (!part || !isWide) return part;
  return (
    <Card tone="paper" className="h-full rounded-3xl p-4.5 md:p-7" testID="after-feedback">
      {part}
    </Card>
  );
}
