import type { ConversationView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import type { ConsoleThreadState } from "./console-composer";
import { RaiseEnquiryAction } from "./raise-enquiry-action";
import { RequestFromChatAction } from "./request-from-chat-action";

/**
 * What a chat may become (AConsole), quietly under the field: a request of their wedding, an enquiry the hotel team
 * works on, or closed.
 *
 *   <ConversationActions conversation={conversation} thread={thread} />
 */
export function ConversationActions({
  conversation,
  thread,
}: {
  readonly conversation: ConversationView;
  readonly thread: ConsoleThreadState;
}) {
  return (
    <Row gap={6} wrap>
      <RequestFromChatAction conversation={conversation} />
      <RaiseEnquiryAction conversation={conversation} />
      {conversation.status === "closed" ? null : (
        <Button
          variant="link"
          loading={thread.close.isPending}
          onPress={() => thread.close.mutate(conversation.id)}
          testID="console-close"
        >
          Close this chat
        </Button>
      )}
    </Row>
  );
}
