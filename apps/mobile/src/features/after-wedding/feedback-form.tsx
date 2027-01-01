import { View } from "react-native";

import { useIsOnline } from "@ampm/api-client";
import { KEEP_DOING_MAX } from "@ampm/core";
import { Button, Card, Checkbox, FormArea, Input, RatingInput, Text } from "@ampm/ui";

import { useFeedback } from "./use-feedback";

const ASK = "How did we do?";

/** What is asked, and what one and five mean. */
function Asked() {
  return (
    <View>
      <Text variant="heading" accessibilityRole="header" className="text-4xl">
        {ASK}
      </Text>
      <Text className="pt-1.5 text-md">One if we let you down, five if it was all you hoped.</Text>
    </View>
  );
}

/**
 * How it was, asked once of each of the family (AFeedback, CP-40, D-428): one to five, what to keep doing, and whether AMPM
 * may quote it, which nobody ticks for them.
 *
 *   <FeedbackForm projectId={wedding.id} />
 */
export function FeedbackForm({ projectId }: { readonly projectId: string }) {
  const { draft, set, ratingError, isSending, send } = useFeedback(projectId);
  const isOnline = useIsOnline();
  return (
    <Card padding="none" className="gap-5 p-5 md:px-8 md:py-7" testID="feedback-form">
      <FormArea gap={5}>
        <Asked />
        <RatingInput
          {...{ label: ASK, errorText: ratingError, testID: "feedback-rating" }}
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
          {...{ size: "lg", fullWidth: true, testID: "feedback-send" }}
          disabled={!isOnline}
          loading={isSending}
          onPress={send}
        >
          {isOnline ? "Send" : "Sending it needs a signal"}
        </Button>
      </FormArea>
    </Card>
  );
}
