import { View } from "react-native";

import { useChatMessages } from "@ampm/api-client";
import type { ChatMessageView } from "@ampm/core";
import { Callout, ChatComposer, QueryErrorState } from "@ampm/ui";

import { chatRequestStanding, requestHref } from "@/features/requests/requests.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { composerPlaceholder, MESSAGE_MAX_LENGTH } from "./chat.format";
import { ChatRequestLink } from "./chat-request-link";
import { ThreadMessages } from "./thread-messages";
import { useChatRequestLinks } from "./use-chat-request-links";
import type { ChatThread } from "./use-chat-thread";

export interface ThreadPartProps {
  readonly thread: ChatThread;
}

/** The field to write in, with the closed conversation's note above it; nothing while the conversation can't be read. */
export function ThreadComposer({ thread }: ThreadPartProps) {
  const { isWide } = useWindowClass();
  if (thread.conversation.isError) return null;
  const isClosed = thread.conversation.data?.status === "closed";
  return (
    <View className="gap-3">
      {isClosed ? (
        <Callout kind="info" title="This one is closed. Write to open it again." />
      ) : null}
      <ChatComposer
        look="pill"
        placeholder={composerPlaceholder(thread.conversation.data, isWide)}
        value={thread.draft}
        onChangeText={thread.changeDraft}
        onSend={thread.sendDraft}
        sending={thread.isSending}
        disabled={!thread.conversation.data}
        maxLength={MESSAGE_MAX_LENGTH}
      />
    </View>
  );
}

export interface ThreadWordsProps extends ThreadPartProps {
  readonly conversationId: string;
}

/** The words, and under one of the family's the request it became. */
export function ThreadWords({ conversationId, thread }: ThreadWordsProps) {
  const messages = useChatMessages(conversationId);
  const requestOf = useChatRequestLinks(conversationId);
  const goToSignIn = useGoToSignIn();
  const link = usePageLink();
  const { conversation, typing } = thread;
  if (conversation.isError) {
    return (
      <QueryErrorState
        error={conversation.error}
        onRetry={conversation.refetch}
        onSignIn={goToSignIn}
      />
    );
  }
  const under = ({ id, mine }: ChatMessageView) => {
    const request = requestOf(id);
    if (!request) return null;
    const standing = chatRequestStanding(request.status);
    return (
      <ChatRequestLink
        {...{ request, standing }}
        link={link(requestHref(request.id))}
        isAtEnd={mine}
      />
    );
  };
  return <ThreadMessages messages={messages} typing={typing} under={under} />;
}
