import { useState } from "react";

import type { ConversationView } from "@ampm/core";
import { Button, ConfirmSheet, ScreenHeader, Section } from "@ampm/ui";

import { answeringName } from "./chat.format";
import type { ChatThread } from "./use-chat-thread";

/** "Your hotel request, closed": what it is about, and that it is over when it is. */
function aboutLine(conversation: ConversationView | undefined): string {
  if (!conversation) return "One moment";
  return conversation.status === "closed"
    ? `${conversation.subject}, closed`
    : conversation.subject;
}

/** Closes it once they say so; a new message opens the conversation again. */
function CloseChat({
  thread,
  isShort,
}: {
  readonly thread: ChatThread;
  readonly isShort: boolean;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const { data } = thread.conversation;
  if (!data || data.status === "closed") return null;
  const done = (): void => setIsAsking(false);
  return (
    <>
      <Button
        variant={isShort ? "link" : "secondary"}
        onPress={() => setIsAsking(true)}
        accessibilityLabel="Close this chat"
        testID="thread-close"
      >
        {isShort ? "Close" : "Close this chat"}
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={done}
        title="Close this chat?"
        description="Write in it again whenever you like, and it opens again."
        confirmLabel="Close it"
        loading={thread.close.isPending}
        onConfirm={() => thread.close.mutate(data.id, { onSettled: done })}
        testID="thread-close-sheet"
      />
    </>
  );
}

export interface ChatThreadHeaderProps {
  readonly thread: ChatThread;
  /** On a phone, where the conversation is the page: the way back to them all. */
  readonly onBack?: (() => void) | undefined;
}

/**
 * Who at AMPM is answering, over what it is about: the page's own title on a phone, and the open conversation's at a desk
 * (AMessages). Closing it is a quiet button while it is open.
 *
 *   <ChatThreadHeader thread={thread} onBack={back} />
 */
export function ChatThreadHeader({ thread, onBack }: ChatThreadHeaderProps) {
  const { data } = thread.conversation;
  const about = aboutLine(data);
  if (!onBack) {
    return (
      <Section
        title={answeringName(data)}
        lead={about}
        trailing={<CloseChat thread={thread} isShort={false} />}
        testID="thread-header"
      />
    );
  }
  return (
    <ScreenHeader
      title={answeringName(data)}
      titleClassName="text-3xl md:text-4xl"
      subtitle={about}
      onBack={onBack}
      trailing={<CloseChat thread={thread} isShort />}
      testID="thread-header"
    />
  );
}
