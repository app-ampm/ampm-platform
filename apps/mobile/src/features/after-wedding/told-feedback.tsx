import { RATING_MAX, type OwnFeedback } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

/** What they gave and wrote, and who may read it. */
const toldLine = ({ rating, keepDoing, mayQuote }: OwnFeedback): string =>
  [
    `${uiCopy.rating.given(rating, RATING_MAX)}.`,
    keepDoing ? `“${keepDoing}”` : null,
    mayQuote ? "AMPM may quote it, without your names." : "Only AMPM’s own team reads it.",
  ]
    .filter(Boolean)
    .join(" ");

/**
 * What the reader told AMPM, once they have (AWedClosed): it is sent once, so it stands as they wrote it.
 *
 *   <ToldFeedback feedback={after.feedback} />
 */
export function ToldFeedback({ feedback }: { readonly feedback: OwnFeedback }) {
  return (
    <NotePanel
      icon="check"
      title="Thank you for telling us"
      text={toldLine(feedback)}
      testID="feedback-told"
    />
  );
}
