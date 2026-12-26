import { useIsOnline } from "@ampm/api-client";
import { KEEP_DOING_MAX } from "@ampm/core";
import { Button, Checkbox, FormArea, Input, RatingInput, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { useFeedback } from "./use-feedback";

const ASK = "How did we do?";

/**
 * How it was, asked once of each of the family (App-After, CP-40, D-428): one to five, what to keep doing, and whether AMPM
 * may quote it, which nobody ticks for them.
 *
 *   <FeedbackForm projectId={wedding.id} />
 */
export function FeedbackForm({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const { draft, set, ratingError, isSending, send } = useFeedback(projectId);
  const isOnline = useIsOnline();
  return (
    <FormArea gap={4} testID="feedback-form">
      <Text variant={isWide ? "heading" : "display"} accessibilityRole="header">
        {ASK}
      </Text>
      <RatingInput
        {...{ label: ASK, on: "paper", errorText: ratingError, testID: "feedback-rating" }}
        helpText="One if we let you down, five if it was all you hoped"
        value={draft.rating}
        onChange={(rating) => set({ rating })}
      />
      <Input
        {...{ label: "What should we keep doing?", testID: "feedback-words", multiline: true }}
        placeholder="e.g. Showing us every version first"
        value={draft.keepDoing}
        onChangeText={(keepDoing) => set({ keepDoing })}
        maxLength={KEEP_DOING_MAX}
      />
      <Checkbox
        {...{ label: "AMPM may quote this, without our names", testID: "feedback-quote" }}
        checked={draft.mayQuote}
        onCheckedChange={(mayQuote) => set({ mayQuote })}
      />
      <Button
        {...{ variant: isWide ? "ink" : "primary", fullWidth: !isWide, testID: "feedback-send" }}
        disabled={!isOnline}
        loading={isSending}
        onPress={send}
      >
        {isOnline ? "Send" : "Sending it needs a signal"}
      </Button>
    </FormArea>
  );
}
