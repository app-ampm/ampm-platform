import type { ConversationView } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import type { ConsoleThreadState } from "./console-composer";
import { RaiseEnquiryAction } from "./raise-enquiry-action";
import { RequestFromChatAction } from "./request-from-chat-action";

/** What a chat may become: a request of their wedding, an enquiry the hotel team works on, or closed. */
export function ConversationActions({
  conversation,
  thread,
}: {
  readonly conversation: ConversationView;
  readonly thread: ConsoleThreadState;
}) {
  return (
    <Stack gap={2.5}>
      <RequestFromChatAction conversation={conversation} />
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
