import type { ConversationView } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import type { ConsoleThreadState } from "./console-composer";
import { RaiseEnquiryAction } from "./raise-enquiry-action";

/** What a chat may become: an enquiry the hotel team works on, or closed. Both keep every word. */
export function ConversationActions({
  conversation,
  thread,
}: {
  readonly conversation: ConversationView;
  readonly thread: ConsoleThreadState;
}) {
  return (
    <Stack gap={2.5}>
      <RaiseEnquiryAction conversation={conversation} />
      {conversation.status === "closed" ? null : (
        <Button
          variant="ghost"
          size="sm"
          fullWidth
          loading={thread.close.isPending}
          onPress={() => thread.close.mutate(conversation.id)}
          testID="console-close"
        >
          Close this chat
        </Button>
      )}
    </Stack>
  );
}
