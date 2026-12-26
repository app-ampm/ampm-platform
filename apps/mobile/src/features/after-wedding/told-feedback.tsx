import type { OwnFeedback } from "@ampm/core";
import { Rating, Stack, Text } from "@ampm/ui";

/**
 * What the reader told AMPM, once they have: it is sent once, so it stands as they wrote it.
 *
 *   <ToldFeedback feedback={after.feedback} />
 */
export function ToldFeedback({ feedback }: { readonly feedback: OwnFeedback }) {
  return (
    <Stack gap={3} testID="feedback-told">
      <Text variant="heading" accessibilityRole="header">
        Thank you for telling us
      </Text>
      <Rating value={feedback.rating} on="paper" />
      {feedback.keepDoing ? <Text>{`“${feedback.keepDoing}”`}</Text> : null}
      <Text tone="muted" className="text-sm">
        {feedback.mayQuote
          ? "AMPM may quote it, without your names."
          : "Only AMPM’s own team reads it."}
      </Text>
    </Stack>
  );
}
