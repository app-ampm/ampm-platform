import { useChatMessages } from "@ampm/api-client";
import type { ChatMessageView } from "@ampm/core";
import { Card } from "@ampm/ui";

import { ChatRequestLink } from "@/features/chat/chat-request-link";
import { ThreadMessages } from "@/features/chat/thread-messages";
import { useChatRequestLinks } from "@/features/chat/use-chat-request-links";
import { teamRequestChip, teamRequestHref } from "@/features/wedding-requests/queue.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ConsoleComposer, type ConsoleThreadState } from "./console-composer";
import { ConsoleThreadHeader, type ConsoleThreadHeaderProps } from "./console-thread-header";
import { ConversationGate } from "./conversation-gate";

export interface ConsoleConversationProps extends Pick<
  ConsoleThreadHeaderProps,
  "onBack" | "onShowClient"
> {
  readonly conversationId: string;
  readonly thread: ConsoleThreadState;
}

/** The words themselves, staff's own naming who wrote them, and under one the request it became. */
function Words({ conversationId, thread }: ConsoleConversationProps) {
  const messages = useChatMessages(conversationId);
  const requestOf = useChatRequestLinks(conversationId);
  const link = usePageLink();
  const under = ({ id }: ChatMessageView) => {
    const request = requestOf(id);
    if (!request) return null;
    const standing = teamRequestChip(request.status).label;
    return (
      <ChatRequestLink
        {...{ request, standing }}
        link={link(teamRequestHref(request.id))}
        isAtEnd={false}
      />
    );
  };
  return <ThreadMessages messages={messages} typing={thread.typing} namesOwn under={under} />;
}

/** A phone's and a tablet's chat (Team-Chat): it has the page, and the answer sits in the footer. */
export function PageConversation(props: ConsoleConversationProps) {
  return (
    <ConversationGate thread={props.thread}>
      {(conversation) => (
        <>
          <ConsoleThreadHeader {...props} conversation={conversation} />
          <Words {...props} />
        </>
      )}
    </ConversationGate>
  );
}

/** The desk's chat (Admin-Inbox): its own night card, with the answer on paper at its foot. */
export function DeskConversation(props: ConsoleConversationProps) {
  return (
    <Card className="min-h-0 min-w-0 flex-1 gap-3.5 rounded-3xl md:px-5.5 md:py-5">
      <ConversationGate thread={props.thread}>
        {(conversation) => (
          <>
            <ConsoleThreadHeader {...props} conversation={conversation} />
            <Words {...props} />
            <ConsoleComposer thread={props.thread} />
          </>
        )}
      </ConversationGate>
    </Card>
  );
}
